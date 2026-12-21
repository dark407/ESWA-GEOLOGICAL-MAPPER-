import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  BoreholeRecord,
  CoreRunRecord,
  CoreBoxPhotoRecord,
  StrataLayerRecord,
  SptSampleRecord,
  calculateRunMetrics,
  calculateBoreholeSummary,
  calculateSptNValue,
  hasSptEnabled,
  getRqdBadgeColor,
  WEATHERING_GRADES,
  STRENGTH_GRADES,
  COMMON_LITHOLOGIES,
  FIELD_STRATA_PRESETS,
  CORE_DIAMETERS,
  DRILLING_METHODS,
  loadBoreholeRecordsFromStorage,
  saveBoreholeRecordsToStorage,
  createEmptyBorehole,
  createFieldBorelogReferenceExample,
  setActiveBoreholeId,
} from '../engine/coreLoggingEngine';
import {
  buildHimalayanCoreBoreholes,
  seedHimalayanCoreLogsIfEmpty,
} from '../engine/himalayanSampleDataEngine';
import { IndustryMode } from '../types/tunnel';
import {
  GeologistUserProfile,
  syncCoreLogForAiTraining,
} from '../engine/userCloudAndPackageEngine';
import { syncEngineeringModuleRecord } from '../engine/engineeringPersistenceEngine';
import { CoreLogReportModal } from './CoreLogReportModal';
import { CoreDataAndStorageModal } from './CoreDataAndStorageModal';
import { FieldBorelogGraphicColumn } from './FieldBorelogGraphicColumn';
import { EswaAppBackgroundWatermark } from './EswaBrandIdentity';
import { useTheme } from '../context/ThemeContext';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Edit2,
  Camera,
  ShieldCheck,
  Upload,
  ChevronDown,
  Printer,
  PenTool,
  X,
  Database,
  Layers,
  Flame,
  ShieldAlert,
  FileSpreadsheet,
} from 'lucide-react';

export function createNatmExampleBorehole(): BoreholeRecord {
  const runs: CoreRunRecord[] = [
    {
      id: 'run-natm-1',
      runNumber: 1,
      depthFrom: 0.0,
      depthTo: 3.0,
      runLength: 3.0,
      coreRecovered: 2.76,
      solidCoreRecovered: 2.45,
      soundPiecesOver10cm: 2.22,
      tcrPercent: 92.0,
      scrPercent: 81.7,
      rqdPercent: 74.0,
      rqdRating: 'Fair',
      lithology: 'Granite Gneiss',
      lithologyColor: '#FB7185',
      weathering: 'W2',
      strengthGrade: 'R4',
      fractureFrequency: 4,
      coreBoxNumber: 1,
      discontinuitiesDescription: 'Sub-vertical rough undulating joints, iron stained walls (J1: 045°/75°SE)',
      remarks: 'Moderate groundwater seepage observed at 2.4m',
    },
    {
      id: 'run-natm-2',
      runNumber: 2,
      depthFrom: 3.0,
      depthTo: 6.0,
      runLength: 3.0,
      coreRecovered: 2.85,
      solidCoreRecovered: 2.64,
      soundPiecesOver10cm: 2.46,
      tcrPercent: 95.0,
      scrPercent: 88.0,
      rqdPercent: 82.0,
      rqdRating: 'Good',
      lithology: 'Quartzitic Phyllite',
      lithologyColor: '#38BDF8',
      weathering: 'W1',
      strengthGrade: 'R4',
      fractureFrequency: 3,
      coreBoxNumber: 1,
      discontinuitiesDescription: 'Rough stepped foliation joints with chlorite coating, aperture < 1mm',
      remarks: 'Barton Jr=1.5, Ja=1.0',
    },
    {
      id: 'run-natm-3',
      runNumber: 3,
      depthFrom: 6.0,
      depthTo: 9.0,
      runLength: 3.0,
      coreRecovered: 2.94,
      solidCoreRecovered: 2.82,
      soundPiecesOver10cm: 2.73,
      tcrPercent: 98.0,
      scrPercent: 94.0,
      rqdPercent: 91.0,
      rqdRating: 'Excellent',
      lithology: 'Quartzite',
      lithologyColor: '#F59E0B',
      weathering: 'W1',
      strengthGrade: 'R5',
      fractureFrequency: 2,
      coreBoxNumber: 2,
      discontinuitiesDescription: 'Tight planar joints with silica healing, hard strong intact rock',
      remarks: 'UCS estimated 110 MPa',
    },
    {
      id: 'run-natm-4',
      runNumber: 4,
      depthFrom: 9.0,
      depthTo: 12.0,
      runLength: 3.0,
      coreRecovered: 2.64,
      solidCoreRecovered: 2.10,
      soundPiecesOver10cm: 1.74,
      tcrPercent: 88.0,
      scrPercent: 70.0,
      rqdPercent: 58.0,
      rqdRating: 'Fair',
      lithology: 'Sheared Quartzite',
      lithologyColor: '#F43F5E',
      weathering: 'W2',
      strengthGrade: 'R3',
      fractureFrequency: 6,
      coreBoxNumber: 2,
      discontinuitiesDescription: 'Minor shear seam with clayey gouge 5mm, slickensided surfaces',
      remarks: 'Overbreak hazard zone in tunnel crown arch',
    },
    {
      id: 'run-natm-5',
      runNumber: 5,
      depthFrom: 12.0,
      depthTo: 15.0,
      runLength: 3.0,
      coreRecovered: 2.88,
      solidCoreRecovered: 2.70,
      soundPiecesOver10cm: 2.55,
      tcrPercent: 96.0,
      scrPercent: 90.0,
      rqdPercent: 85.0,
      rqdRating: 'Good',
      lithology: 'Quartzitic Phyllite',
      lithologyColor: '#38BDF8',
      weathering: 'W1',
      strengthGrade: 'R4',
      fractureFrequency: 3,
      coreBoxNumber: 3,
      discontinuitiesDescription: 'Planar stepped foliation, unweathered walls, no filling',
      remarks: 'Q-value: 12.5 (Good Rock)',
    },
    {
      id: 'run-natm-6',
      runNumber: 6,
      depthFrom: 15.0,
      depthTo: 18.0,
      runLength: 3.0,
      coreRecovered: 3.0,
      solidCoreRecovered: 2.88,
      soundPiecesOver10cm: 2.85,
      tcrPercent: 100.0,
      scrPercent: 96.0,
      rqdPercent: 95.0,
      rqdRating: 'Excellent',
      lithology: 'Quartzite',
      lithologyColor: '#F59E0B',
      weathering: 'W1',
      strengthGrade: 'R5',
      fractureFrequency: 1,
      coreBoxNumber: 3,
      discontinuitiesDescription: 'Very widely spaced joints (> 1.0m), fresh rock mass',
      remarks: 'RMR89: 68 (Class II Good Rock)',
    },
  ];

  return {
    id: 'bh-natm-01',
    boreholeId: 'BH-NATM-01',
    projectName: 'Himalayan Hydro Headrace Tunnel (HRT-01)',
    tunnelName: 'Adit-2 Face North (CH 12+450.50 m)',
    chainageLabel: 'CH 12+450.50 m',
    collarElevation: 1450.0,
    coordinates: {
      northing: '3542100.00',
      easting: '489200.00',
      elevation: '1450.00',
    },
    inclinationDeg: -90,
    azimuthDeg: 0,
    drillingMethod: 'Wireline Diamond Core (Triple Tube HQ3)',
    coreDiameter: 'HQ3 (61.1 mm)',
    drillingContractor: 'Himalayan Geo-Drill Corp.',
    pmcConsultant: 'Geoconsult Hydro Engineers',
    clientEmployer: 'National Hydroelectric Power Corp.',
    loggedBy: 'Dr. A. Sharma (Sr. Geotechnical Geologist)',
    reviewedBy: 'Chief Tunnel Geologist',
    startDate: new Date().toISOString().split('T')[0],
    completionDate: new Date().toISOString().split('T')[0],
    waterTableDepth: 4.5,
    runs,
    photos: [],
    signOff: {
      contractorName: 'Er. Rajesh Kumar',
      contractorDesignation: 'Lead Drilling Engineer',
      contractorDate: new Date().toISOString().split('T')[0],
      pmcName: 'Dr. A. Sharma',
      pmcDesignation: 'Sr. Geotechnical Geologist',
      pmcDate: new Date().toISOString().split('T')[0],
      clientName: 'Er. P. K. Verma',
      clientDesignation: 'Executive Engineer (Civil/Tunnel)',
      clientDate: new Date().toISOString().split('T')[0],
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function createMiningExampleBorehole(): BoreholeRecord {
  const runs: CoreRunRecord[] = [
    {
      id: 'run-min-1',
      runNumber: 1,
      depthFrom: 0.0,
      depthTo: 6.0,
      runLength: 6.0,
      coreRecovered: 5.76,
      solidCoreRecovered: 5.2,
      soundPiecesOver10cm: 5.04,
      tcrPercent: 96.0,
      scrPercent: 86.7,
      rqdPercent: 84.0,
      rqdRating: 'Good',
      lithology: 'Amphibolite Schist (HW)',
      lithologyColor: '#64748B',
      weathering: 'W2',
      strengthGrade: 'R4',
      fractureFrequency: 3,
      assayGrade: '0.22 g/t Au',
      oreZone: 'Waste',
      coreBoxNumber: 'BX-01',
      discontinuitiesDescription: 'Alpha: 42°, Beta: 115°. Weak chloritic foliation, minor 0.5% py stringers. Sample ID: S-620-01 (Regular).',
      remarks: 'Hanging Wall waste rock contact',
    },
    {
      id: 'run-min-2',
      runNumber: 2,
      depthFrom: 6.0,
      depthTo: 12.0,
      runLength: 6.0,
      coreRecovered: 5.88,
      solidCoreRecovered: 5.4,
      soundPiecesOver10cm: 5.28,
      tcrPercent: 98.0,
      scrPercent: 90.0,
      rqdPercent: 88.0,
      rqdRating: 'Good',
      lithology: 'Silicified Quartz-Sulfide Lode',
      lithologyColor: '#F59E0B',
      weathering: 'W1',
      strengthGrade: 'R4',
      fractureFrequency: 2,
      assayGrade: '4.85 g/t Au',
      oreZone: 'High Grade',
      coreBoxNumber: 'BX-02',
      discontinuitiesDescription: 'Alpha: 68°, Beta: 135°. Moderate Silicification (3/5), 4.5% Pyrite & Chalcopyrite. Sample ID: S-620-02 (Regular).',
      remarks: 'HW Ore Contact crossed at 6.0m',
    },
    {
      id: 'run-min-3',
      runNumber: 3,
      depthFrom: 12.0,
      depthTo: 18.0,
      runLength: 6.0,
      coreRecovered: 6.0,
      solidCoreRecovered: 5.7,
      soundPiecesOver10cm: 5.64,
      tcrPercent: 100.0,
      scrPercent: 95.0,
      rqdPercent: 94.0,
      rqdRating: 'Excellent',
      lithology: 'Massive Quartz-Sulfide Lode (Champion Core)',
      lithologyColor: '#EAB308',
      weathering: 'W1',
      strengthGrade: 'R5',
      fractureFrequency: 1,
      assayGrade: '14.20 g/t Au',
      oreZone: 'High Grade',
      coreBoxNumber: 'BX-03',
      discontinuitiesDescription: 'Alpha: 74°, Beta: 142°. Intense Silicification + Sericite (5/5), 12% Coarse Pyrite, Galena, Sphalerite & Visible Gold specks. Sample ID: S-620-03 (Regular).',
      remarks: 'Bonanza High-Grade Lode Core intercept',
    },
    {
      id: 'run-min-4',
      runNumber: 4,
      depthFrom: 18.0,
      depthTo: 20.0,
      runLength: 2.0,
      coreRecovered: 2.0,
      solidCoreRecovered: 2.0,
      soundPiecesOver10cm: 2.0,
      tcrPercent: 100.0,
      scrPercent: 100.0,
      rqdPercent: 100.0,
      rqdRating: 'Excellent',
      lithology: 'Certified Reference Material (CRM)',
      lithologyColor: '#10B981',
      weathering: 'W1',
      strengthGrade: 'R5',
      fractureFrequency: 0,
      assayGrade: '7.66 g/t Au',
      oreZone: 'High Grade',
      coreBoxNumber: 'QAQC',
      discontinuitiesDescription: 'Standard OREAS 256 CRM insert. Certified Au: 7.66 ± 0.18 g/t. Sample ID: S-620-04 (CRM Standard). Alpha: 0°, Beta: 0°.',
      remarks: 'QA/QC Standard Reference Insertion',
    },
    {
      id: 'run-min-5',
      runNumber: 5,
      depthFrom: 20.0,
      depthTo: 24.0,
      runLength: 4.0,
      coreRecovered: 3.68,
      solidCoreRecovered: 3.0,
      soundPiecesOver10cm: 2.72,
      tcrPercent: 92.0,
      scrPercent: 75.0,
      rqdPercent: 68.0,
      rqdRating: 'Fair',
      lithology: 'Silicified Shear Zone',
      lithologyColor: '#F97316',
      weathering: 'W2',
      strengthGrade: 'R3',
      fractureFrequency: 5,
      assayGrade: '6.40 g/t Au',
      oreZone: 'High Grade',
      coreBoxNumber: 'BX-04',
      discontinuitiesDescription: 'Alpha: 65°, Beta: 130°. Sericitic Alteration (4/5), 6.0% Pyrite stringers. Sample ID: S-620-05 (Regular).',
      remarks: 'Mineralized footwall shear zone',
    },
    {
      id: 'run-min-6',
      runNumber: 6,
      depthFrom: 24.0,
      depthTo: 30.0,
      runLength: 6.0,
      coreRecovered: 5.82,
      solidCoreRecovered: 5.3,
      soundPiecesOver10cm: 5.16,
      tcrPercent: 97.0,
      scrPercent: 88.3,
      rqdPercent: 86.0,
      rqdRating: 'Good',
      lithology: 'Footwall Altered Basalt',
      lithologyColor: '#14B8A6',
      weathering: 'W1',
      strengthGrade: 'R4',
      fractureFrequency: 3,
      assayGrade: '1.15 g/t Au',
      oreZone: 'Low Grade',
      coreBoxNumber: 'BX-05',
      discontinuitiesDescription: 'Alpha: 52°, Beta: 120°. Chloritic Alteration (2/5), 1.8% Disseminated Pyrite. Sample ID: S-620-06 (Regular).',
      remarks: 'Sub-economic mineralized halo',
    },
    {
      id: 'run-min-7',
      runNumber: 7,
      depthFrom: 30.0,
      depthTo: 36.0,
      runLength: 6.0,
      coreRecovered: 5.94,
      solidCoreRecovered: 5.6,
      soundPiecesOver10cm: 5.52,
      tcrPercent: 99.0,
      scrPercent: 93.3,
      rqdPercent: 92.0,
      rqdRating: 'Excellent',
      lithology: 'Footwall Basalt Host Rock',
      lithologyColor: '#475569',
      weathering: 'W1',
      strengthGrade: 'R5',
      fractureFrequency: 2,
      assayGrade: '0.08 g/t Au',
      oreZone: 'Waste',
      coreBoxNumber: 'BX-06',
      discontinuitiesDescription: 'Alpha: 45°, Beta: 110°. Fresh footwall basalt, tight calcite veinlets. Sample ID: S-620-07 (Regular).',
      remarks: 'Waste Footwall Contact confirmed',
    },
  ];

  return {
    id: 'ddh-min-620-01',
    boreholeId: 'DDH-MIN-620-01',
    projectName: 'Kolar Deep Underground Gold-Copper Mine',
    tunnelName: 'Stope Drive HW-DRV-04 (Cut #14)',
    chainageLabel: 'Level 620 mRL',
    collarElevation: 620.0,
    coordinates: {
      northing: '28910.15',
      easting: '14250.40',
      elevation: '620.00',
    },
    inclinationDeg: -55,
    azimuthDeg: 45,
    drillingMethod: 'Underground Wireline Diamond Drilling (NQ2 50.5mm)',
    coreDiameter: 'NQ2 (50.5 mm)',
    drillingContractor: 'Deep Mine Diamond Drilling Corp.',
    pmcConsultant: 'SRK Mining Consultants',
    clientEmployer: 'Kolar Gold Fields Mining Ltd',
    loggedBy: 'Geologist (Mine Geology Dept.)',
    reviewedBy: 'Chief Production Geologist',
    startDate: new Date().toISOString().split('T')[0],
    completionDate: new Date().toISOString().split('T')[0],
    waterTableDepth: 12.0,
    runs,
    photos: [],
    signOff: {
      contractorName: 'Mark Henderson',
      contractorDesignation: 'Underground Rig Supervisor',
      contractorDate: new Date().toISOString().split('T')[0],
      pmcName: 'Geologist (Mine Geology Dept.)',
      pmcDesignation: 'Mine Resource Geologist',
      pmcDate: new Date().toISOString().split('T')[0],
      clientName: 'Chief Production Geologist',
      clientDesignation: 'Chief Mine Geologist',
      clientDate: new Date().toISOString().split('T')[0],
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function createTbmExampleBorehole(): BoreholeRecord {
  const runs: CoreRunRecord[] = [
    {
      id: 'run-tbm-1',
      runNumber: 1,
      depthFrom: 0.0,
      depthTo: 10.0,
      runLength: 10.0,
      coreRecovered: 9.8,
      solidCoreRecovered: 9.2,
      soundPiecesOver10cm: 8.8,
      tcrPercent: 98.0,
      scrPercent: 92.0,
      rqdPercent: 88.0,
      rqdRating: 'Good',
      lithology: 'Competent Granitic Gneiss',
      lithologyColor: '#6366F1',
      weathering: 'W1',
      strengthGrade: 'R4',
      fractureFrequency: 2,
      coreBoxNumber: 'PB-01',
      discontinuitiesDescription: 'UCS: 125 MPa, CAI: 3.4 (Abrasive), Quartz: 38%. Water Inflow: 0.8 bar (12 L/min). Ahead Hazard: OPTIMAL GROUND.',
      remarks: 'Ahead of cutterhead Ring #0842',
    },
    {
      id: 'run-tbm-2',
      runNumber: 2,
      depthFrom: 10.0,
      depthTo: 22.0,
      runLength: 12.0,
      coreRecovered: 11.52,
      solidCoreRecovered: 10.8,
      soundPiecesOver10cm: 10.2,
      tcrPercent: 96.0,
      scrPercent: 90.0,
      rqdPercent: 85.0,
      rqdRating: 'Good',
      lithology: 'Massive Granodiorite',
      lithologyColor: '#8B5CF6',
      weathering: 'W1',
      strengthGrade: 'R5',
      fractureFrequency: 2,
      coreBoxNumber: 'PB-02',
      discontinuitiesDescription: 'UCS: 145 MPa, CAI: 4.1 (Very Abrasive), Quartz: 46%. Water Inflow: 1.2 bar (18 L/min). Ahead Hazard: HIGH CUTTER WEAR EXPECTED (CLI=38).',
      remarks: 'Prepare gauge disc cutter replacement',
    },
    {
      id: 'run-tbm-3',
      runNumber: 3,
      depthFrom: 22.0,
      depthTo: 32.0,
      runLength: 10.0,
      coreRecovered: 7.2,
      solidCoreRecovered: 4.5,
      soundPiecesOver10cm: 2.8,
      tcrPercent: 72.0,
      scrPercent: 45.0,
      rqdPercent: 28.0,
      rqdRating: 'Poor',
      lithology: 'Fault Shear & Mylonite Zone',
      lithologyColor: '#EF4444',
      weathering: 'W3',
      strengthGrade: 'R2',
      fractureFrequency: 14,
      coreBoxNumber: 'PB-03',
      discontinuitiesDescription: 'UCS: 35 MPa (Low Strength), CAI: 1.8, Quartz: 22%. Water Pressure: 4.8 bar (75 L/min Ingress). Ahead Hazard: WATER-BEARING FAULT SHEAR — PRE-EXCAVATION GROUTING RECOMMENDED.',
      remarks: 'Slow advance, balance EPB pressure and pre-grout',
    },
    {
      id: 'run-tbm-4',
      runNumber: 4,
      depthFrom: 32.0,
      depthTo: 42.0,
      runLength: 10.0,
      coreRecovered: 9.2,
      solidCoreRecovered: 8.4,
      soundPiecesOver10cm: 7.0,
      tcrPercent: 92.0,
      scrPercent: 84.0,
      rqdPercent: 70.0,
      rqdRating: 'Fair',
      lithology: 'Moderately Jointed Gneiss',
      lithologyColor: '#6366F1',
      weathering: 'W2',
      strengthGrade: 'R4',
      fractureFrequency: 5,
      coreBoxNumber: 'PB-04',
      discontinuitiesDescription: 'UCS: 95 MPa, CAI: 3.2, Quartz: 34%. Water Inflow: 2.1 bar (28 L/min). Ahead Hazard: STABLE TRANSITION GROUND.',
      remarks: 'Transition out of fault zone',
    },
    {
      id: 'run-tbm-5',
      runNumber: 5,
      depthFrom: 42.0,
      depthTo: 50.0,
      runLength: 8.0,
      coreRecovered: 7.92,
      solidCoreRecovered: 7.5,
      soundPiecesOver10cm: 7.36,
      tcrPercent: 99.0,
      scrPercent: 93.8,
      rqdPercent: 92.0,
      rqdRating: 'Excellent',
      lithology: 'Hard Quartzite Band',
      lithologyColor: '#0EA5E9',
      weathering: 'W1',
      strengthGrade: 'R5',
      fractureFrequency: 1,
      coreBoxNumber: 'PB-05',
      discontinuitiesDescription: 'UCS: 160 MPa, CAI: 4.8 (Extremely Abrasive), Quartz: 68%. Water Inflow: 0.5 bar (8 L/min). Ahead Hazard: HIGH THRUST / LOW PENETRATION ZONE.',
      remarks: 'Increase cutter thrust to 14,500 kN, advance rate ~35 mm/min',
    },
  ];

  return {
    id: 'probe-tbm-r0842',
    boreholeId: 'PROBE-TBM-R0842',
    projectName: 'Metro Line-4 Twin Bore TBM Tunnel',
    tunnelName: 'South Drive (Downline) — Ring #0842',
    chainageLabel: 'CH 04+215.00 m',
    collarElevation: 112.5,
    coordinates: {
      northing: '210452.80',
      easting: '89421.30',
      elevation: '112.50',
    },
    inclinationDeg: 2,
    azimuthDeg: 185,
    drillingMethod: 'TBM Cutterhead Center-Port Diamond Rotary Probe Drill',
    coreDiameter: 'BQ (36.5 mm)',
    drillingContractor: 'Herrenknecht TBM Site Services',
    pmcConsultant: 'Systra-Egis Metro Joint Venture',
    clientEmployer: 'Metro Rail Transit Authority',
    loggedBy: 'TBM Lead Tunnel Geologist',
    reviewedBy: 'TBM Project Manager',
    startDate: new Date().toISOString().split('T')[0],
    completionDate: new Date().toISOString().split('T')[0],
    waterTableDepth: 6.0,
    runs,
    photos: [],
    signOff: {
      contractorName: 'Er. Francois Laurent',
      contractorDesignation: 'TBM Drilling Superintendent',
      contractorDate: new Date().toISOString().split('T')[0],
      pmcName: 'TBM Lead Tunnel Geologist',
      pmcDesignation: 'Lead Geotechnical Geologist',
      pmcDate: new Date().toISOString().split('T')[0],
      clientName: 'TBM Project Manager',
      clientDesignation: 'Chief Resident Engineer',
      clientDate: new Date().toISOString().split('T')[0],
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

interface CoreLoggingWorkspaceProps {
  onBackToMain: () => void;
  onOpenGlobalSettings?: () => void;
  activeGeologistProfile?: GeologistUserProfile | null;
  industryMode?: IndustryMode;
}

export const CoreLoggingWorkspace: React.FC<CoreLoggingWorkspaceProps> = React.memo(({
  onBackToMain,
  onOpenGlobalSettings,
  activeGeologistProfile,
  industryMode,
}) => {
  const { palette } = useTheme();
  const activeIndustryMode: IndustryMode =
    industryMode ||
    (typeof window !== 'undefined'
      ? (localStorage.getItem('eswa_active_industry_mode') as IndustryMode) ||
        (localStorage.getItem('eswa_default_industry_mode') as IndustryMode)
      : undefined) ||
    'NATM';

  const getModeStorageKey = (mode: IndustryMode) => `eswa_core_logs_${mode}`;
  const getModeActiveIdKey = (mode: IndustryMode) => `eswa_active_borehole_id_${mode}`;

  const loadBoreholesForMode = (mode: IndustryMode): BoreholeRecord[] => {
    try {
      const raw = localStorage.getItem(getModeStorageKey(mode));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return [];
  };

  const persistBoreholesForMode = (list: BoreholeRecord[], activeId?: string) => {
    setBoreholes(list);
    try {
      localStorage.setItem(getModeStorageKey(activeIndustryMode), JSON.stringify(list));
      saveBoreholeRecordsToStorage(list);
      if (activeId) {
        localStorage.setItem(getModeActiveIdKey(activeIndustryMode), activeId);
        setActiveBoreholeId(activeId);
      }
      const targetBh =
        (activeId ? list.find((b) => b.id === activeId) : list[0]) || list[0];
      if (targetBh) {
        void syncEngineeringModuleRecord('core_logs', targetBh.id, {
          ...targetBh,
          industryMode: activeIndustryMode,
          updatedAtIso: targetBh.updatedAt || new Date().toISOString(),
        } as unknown as Record<string, unknown>);
      }
    } catch {}
  };

  const [boreholes, setBoreholes] = useState<BoreholeRecord[]>([]);
  const [activeBoreholeIdState, setActiveBoreholeIdState] = useState<string>('');
  // Show hole detail first when opening Core Logging
  const [activeTab, setActiveTab] = useState<'metadata' | 'runs' | 'visual' | 'photos' | 'signoff' | 'storage'>('metadata');
  const tabHistoryRef = useRef<Array<'metadata' | 'runs' | 'visual' | 'photos' | 'signoff' | 'storage'>>([]);
  const prevTabRef = useRef(activeTab);
  const isPoppingTabRef = useRef(false);

  useEffect(() => {
    if (isPoppingTabRef.current) {
      isPoppingTabRef.current = false;
      prevTabRef.current = activeTab;
      return;
    }
    if (prevTabRef.current !== activeTab) {
      const stack = tabHistoryRef.current;
      if (stack[stack.length - 1] !== prevTabRef.current) {
        stack.push(prevTabRef.current);
        if (stack.length > 30) stack.shift();
      }
      prevTabRef.current = activeTab;
    }
  }, [activeTab]);

  const [isReportOpen, setIsReportOpen] = useState(false);
  const [targetReportBorehole, setTargetReportBorehole] = useState<BoreholeRecord | null>(null);
  const [isCreateBoreholeModalOpen, setIsCreateBoreholeModalOpen] = useState(false);
  const [isStorageCenterOpen, setIsStorageCenterOpen] = useState(false);

  // Rich Create Borehole Form State
  const [newBoreholeForm, setNewBoreholeForm] = useState({
    boreholeId: '',
    projectName: '',
    tunnelName: '',
    chainageLabel: '',
    collarElevation: 1000,
    northing: '',
    easting: '',
    inclinationDeg: -90,
    azimuthDeg: 0,
    coreDiameter: 'HQ3 (61.1 mm)',
    drillingMethod: 'Wireline Diamond Core (Triple Tube HQ3)',
    drillingContractor: '',
    pmcConsultant: '',
    clientEmployer: '',
    loggedBy: '',
    startDate: new Date().toISOString().split('T')[0],
    waterTableDepth: '',
    includeSpt: false,
  });

  // Run editing state
  const [editingRun, setEditingRun] = useState<CoreRunRecord | null>(null);
  const [isRunModalOpen, setIsRunModalOpen] = useState(false);
  const [selectedDepthM, setSelectedDepthM] = useState<number | null>(null);

  // Photo editing state
  const [editingPhoto, setEditingPhoto] = useState<CoreBoxPhotoRecord | null>(null);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);

  // Digital Signature Canvas reference
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawingSig, setIsDrawingSig] = useState(false);
  const [activeSigRole, setActiveSigRole] = useState<'contractor' | 'pmc' | 'client' | null>(null);

  // Load boreholes on mount and when industry mode changes
  useEffect(() => {
    let list = loadBoreholesForMode(activeIndustryMode);
    if (list.length === 0 || (list.length === 1 && (list[0].runs?.length ?? 0) === 0)) {
      const seeded = seedHimalayanCoreLogsIfEmpty(activeIndustryMode, false);
      if (seeded.length > 0) {
        list = seeded;
      }
    }
    if (list.length === 0) {
      const initialBh = createEmptyBorehole(
        activeIndustryMode === 'MINING'
          ? 'DDH-01'
          : activeIndustryMode === 'TBM'
          ? 'PRB-01'
          : activeIndustryMode === 'SURFACE_MAPPING'
          ? 'BH-SURF-01'
          : 'BH-01'
      );
      list = [initialBh];
      try {
        localStorage.setItem(getModeStorageKey(activeIndustryMode), JSON.stringify(list));
      } catch {}
    }
    setBoreholes(list);
    const lastActive =
      typeof window !== 'undefined'
        ? localStorage.getItem(getModeActiveIdKey(activeIndustryMode))
        : null;
    if (lastActive && list.some((b) => b.id === lastActive)) {
      setActiveBoreholeIdState(lastActive);
    } else if (list.length > 0) {
      setActiveBoreholeIdState(list[0].id);
      try {
        localStorage.setItem(getModeActiveIdKey(activeIndustryMode), list[0].id);
      } catch {}
    }
  }, [activeIndustryMode]);

  // Sync to mode-specific isolated storage
  const updateBorehole = (updated: BoreholeRecord) => {
    const exists = boreholes.some((b) => b.id === updated.id);
    const nextList = exists
      ? boreholes.map((b) => (b.id === updated.id ? { ...updated, updatedAt: new Date().toISOString() } : b))
      : [{ ...updated, updatedAt: new Date().toISOString() }, ...boreholes];
    const nextActiveId = activeBoreholeIdState || updated.id;
    setActiveBoreholeIdState(nextActiveId);
    persistBoreholesForMode(nextList, updated.id);
  };

  const blankFallbackBorehole = useMemo(() => createEmptyBorehole('BH-01'), []);
  const currentBorehole = boreholes.find((b) => b.id === activeBoreholeIdState) || boreholes[0] || blankFallbackBorehole;
  const isSptEnabled = hasSptEnabled(currentBorehole);
  const summary = calculateBoreholeSummary(currentBorehole);
  const rqdBadge = getRqdBadgeColor(summary.overallRqdRating);

  const handleToggleSptMode = (enabled: boolean) => {
    updateBorehole({
      ...currentBorehole,
      includeSpt: enabled,
    });
  };

  // Switch active borehole
  const handleSelectBorehole = (id: string) => {
    setActiveBoreholeIdState(id);
    try {
      localStorage.setItem(getModeActiveIdKey(activeIndustryMode), id);
    } catch {}
  };

  // Load Sample Log (loads 60–80m Himalayan multi-strata dataset matching current industry mode & SPT toggle)
  const handleLoadFieldBorelogSample = (forceSptSample?: boolean) => {
    const useSptSample = typeof forceSptSample === 'boolean' ? forceSptSample : isSptEnabled;
    const himalayanHoles = buildHimalayanCoreBoreholes(activeIndustryMode);
    const primarySample =
      activeIndustryMode === 'NATM' && useSptSample
        ? himalayanHoles[1] || createFieldBorelogReferenceExample()
        : himalayanHoles[0] || createNatmExampleBorehole();
    const himIds = new Set(himalayanHoles.map((h) => h.id));
    const filtered = boreholes.filter((b) => !himIds.has(b.id));
    const nextList = [...himalayanHoles, ...filtered];
    persistBoreholesForMode(nextList, primarySample.id);
    setActiveBoreholeIdState(primarySample.id);
    setActiveTab('runs');
  };

  // Load exact 40.3m Field Borelog #2 from reference photo with 19 SPT tests, N-value graph & Core CRR/RQD
  const handleLoadPhotoBorelog2 = () => {
    const refHole = createFieldBorelogReferenceExample();
    const filtered = boreholes.filter((b) => b.id !== refHole.id);
    const nextList = [refHole, ...filtered];
    setBoreholes(nextList);
    setActiveBoreholeIdState(refHole.id);
    persistBoreholesForMode(nextList, refHole.id);
    setActiveTab('runs');
  };

  // Live length-weighted ore intercept compositor for underground mining
  const oreComposite = useMemo(() => {
    if (activeIndustryMode !== 'MINING') return null;
    const runs = currentBorehole.runs || [];
    const oreRuns = runs.filter((r) => r.oreZone === 'High Grade' && !r.discontinuitiesDescription?.includes('CRM Standard'));
    if (oreRuns.length === 0) return null;
    let totalLen = 0;
    let totalAcc = 0;
    let minDepth = Infinity;
    let maxDepth = -Infinity;
    for (const r of oreRuns) {
      const match = r.assayGrade?.match(/([0-9.]+)/);
      const grade = match ? parseFloat(match[1]) : 0;
      if (grade > 0) {
        totalLen += r.runLength;
        totalAcc += r.runLength * grade;
        minDepth = Math.min(minDepth, r.depthFrom);
        maxDepth = Math.max(maxDepth, r.depthTo);
      }
    }
    if (totalLen === 0) return null;
    const weighted = totalAcc / totalLen;
    return {
      from: minDepth,
      to: maxDepth,
      length: totalLen,
      weightedGrade: weighted.toFixed(2),
      accumulation: totalAcc.toFixed(2),
      unit: 'g/t Au',
      cutoff: '2.50 g/t Au',
      lodeName: 'Champion Quartz-Sulfide Lode',
    };
  }, [currentBorehole.runs, activeIndustryMode]);

  // Ahead-of-Face probe summary for TBM
  const tbmProbeSummary = useMemo(() => {
    if (activeIndustryMode !== 'TBM') return null;
    const runs = currentBorehole.runs || [];
    if (runs.length === 0) return null;
    const totalAhead = runs.reduce((acc, r) => acc + r.runLength, 0);
    const avgRqd = runs.reduce((acc, r) => acc + r.rqdPercent, 0) / runs.length;
    return {
      totalAhead: totalAhead.toFixed(1),
      avgRqd: avgRqd.toFixed(1),
      hazardCount: runs.filter((r) => r.discontinuitiesDescription?.includes('FAULT SHEAR') || r.discontinuitiesDescription?.includes('HIGH CUTTER WEAR')).length,
    };
  }, [currentBorehole.runs, activeIndustryMode]);

  // Open Create Borehole Modal with clean blank fields
  const handleOpenCreateBorehole = () => {
    setNewBoreholeForm({
      boreholeId: '',
      projectName: currentBorehole.projectName || '',
      tunnelName: currentBorehole.tunnelName || '',
      chainageLabel: currentBorehole.chainageLabel || '',
      collarElevation: currentBorehole.collarElevation || 0,
      northing: currentBorehole.coordinates?.northing || '',
      easting: currentBorehole.coordinates?.easting || '',
      inclinationDeg: -90,
      azimuthDeg: 0,
      coreDiameter: currentBorehole.coreDiameter || 'HQ3 (61.1 mm)',
      drillingMethod: currentBorehole.drillingMethod || 'Wireline Diamond Core (Triple Tube HQ3)',
      drillingContractor: currentBorehole.drillingContractor || '',
      pmcConsultant: currentBorehole.pmcConsultant || '',
      clientEmployer: currentBorehole.clientEmployer || '',
      loggedBy: activeGeologistProfile?.name || currentBorehole.loggedBy || '',
      startDate: new Date().toISOString().split('T')[0],
      waterTableDepth: '',
      includeSpt: true,
    });
    setIsCreateBoreholeModalOpen(true);
  };

  // Submit Create new borehole
  const handleCreateNewBoreholeSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const customId = newBoreholeForm.boreholeId.trim() || `BH-${boreholes.length + 1}`;
    const newBh = createEmptyBorehole(customId);
    newBh.includeSpt = newBoreholeForm.includeSpt;
    newBh.projectName = newBoreholeForm.projectName.trim() || 'Tunnel Project';
    newBh.tunnelName = newBoreholeForm.tunnelName.trim();
    newBh.chainageLabel = newBoreholeForm.chainageLabel.trim();
    newBh.collarElevation = Number(newBoreholeForm.collarElevation) || 0;
    newBh.inclinationDeg = Number(newBoreholeForm.inclinationDeg) || -90;
    newBh.azimuthDeg = Number(newBoreholeForm.azimuthDeg) || 0;
    newBh.coreDiameter = newBoreholeForm.coreDiameter;
    newBh.drillingMethod = newBoreholeForm.drillingMethod;
    newBh.boreType = newBoreholeForm.drillingMethod;
    newBh.boreDiameterMm = newBoreholeForm.coreDiameter;
    newBh.drillingContractor = newBoreholeForm.drillingContractor.trim();
    newBh.pmcConsultant = newBoreholeForm.pmcConsultant.trim();
    newBh.clientEmployer = newBoreholeForm.clientEmployer.trim();
    newBh.loggedBy = newBoreholeForm.loggedBy.trim() || 'Site Geologist';
    newBh.startDate = newBoreholeForm.startDate || new Date().toISOString().split('T')[0];
    newBh.completionDate = newBoreholeForm.startDate || new Date().toISOString().split('T')[0];
    if (newBoreholeForm.waterTableDepth) {
      newBh.waterTableDepth = parseFloat(newBoreholeForm.waterTableDepth);
    }
    if (newBoreholeForm.northing || newBoreholeForm.easting) {
      newBh.coordinates = {
        northing: newBoreholeForm.northing.trim(),
        easting: newBoreholeForm.easting.trim(),
        elevation: newBh.collarElevation ? `${newBh.collarElevation}m a.s.l.` : undefined,
      };
    }

    const updated = [newBh, ...boreholes];
    setActiveBoreholeIdState(newBh.id);
    persistBoreholesForMode(updated, newBh.id);
    setIsCreateBoreholeModalOpen(false);
    setActiveTab('metadata'); // First show the created hole detail
  };

  // Delete borehole
  const handleDeleteBorehole = (id: string) => {
    const remaining = boreholes.filter((b) => b.id !== id);
    if (remaining.length > 0) {
      setActiveBoreholeIdState(remaining[0].id);
      persistBoreholesForMode(remaining, remaining[0].id);
    } else {
      const freshBh = createEmptyBorehole(
        activeIndustryMode === 'MINING'
          ? 'DDH-01'
          : activeIndustryMode === 'TBM'
          ? 'PRB-01'
          : activeIndustryMode === 'SURFACE_MAPPING'
          ? 'BH-SURF-01'
          : 'BH-01'
      );
      setActiveBoreholeIdState(freshBh.id);
      persistBoreholesForMode([freshBh], freshBh.id);
    }
  };

  // Add / Edit Run helpers
  const handleOpenAddRun = () => {
    const runs = currentBorehole.runs || [];
    const lastRun = runs[runs.length - 1];
    const newFrom = lastRun ? lastRun.depthTo : 0.0;
    const defaultLen = lastRun ? lastRun.runLength : 3.0;
    const newTo = parseFloat((newFrom + defaultLen).toFixed(2));
    const nextRunNumber = lastRun ? lastRun.runNumber + 1 : 1;
    const nextBoxNumber = lastRun ? lastRun.coreBoxNumber : 1;

    const metrics = calculateRunMetrics(newFrom, newTo, defaultLen * 0.95, defaultLen * 0.8);
    const newRun: CoreRunRecord = {
      id: `run-${Date.now()}`,
      runNumber: nextRunNumber,
      depthFrom: newFrom,
      depthTo: newTo,
      runLength: metrics.runLength,
      coreRecovered: metrics.coreRecovered,
      soundPiecesOver10cm: metrics.soundPiecesOver10cm,
      tcrPercent: metrics.tcrPercent,
      rqdPercent: metrics.rqdPercent,
      rqdRating: metrics.rqdRating,
      lithology: lastRun ? lastRun.lithology : 'Granite',
      lithologyColor: lastRun ? lastRun.lithologyColor : '#FB7185',
      weathering: lastRun ? lastRun.weathering : 'W2',
      strengthGrade: lastRun ? lastRun.strengthGrade : 'R4',
      fractureFrequency: lastRun ? lastRun.fractureFrequency : 3,
      coreBoxNumber: nextBoxNumber,
      discontinuitiesDescription: 'Sub-vertical rough joints, clean contacts',
      remarks: '',
    };

    setEditingRun(newRun);
    setIsRunModalOpen(true);
  };

  const handleSaveRun = (run: CoreRunRecord) => {
    const baseRuns = Array.isArray(currentBorehole.runs) ? currentBorehole.runs : [];
    const existingIndex = baseRuns.findIndex((r) => r.id === run.id);
    let nextRuns = [...baseRuns];
    if (existingIndex >= 0) {
      nextRuns[existingIndex] = run;
    } else {
      nextRuns.push(run);
    }
    // Sort runs by depthFrom
    nextRuns.sort((a, b) => (a.depthFrom ?? 0) - (b.depthFrom ?? 0));
    // Renumber runs sequentially
    nextRuns = nextRuns.map((r, idx) => ({ ...r, runNumber: idx + 1 }));

    const nextBorehole = {
      ...currentBorehole,
      runs: nextRuns,
    };
    updateBorehole(nextBorehole);
    try {
      syncCoreLogForAiTraining(nextBorehole, 'MANUAL_TRACE_SAVED');
    } catch {
      // Non-blocking telemetry
    }
    setIsRunModalOpen(false);
    setEditingRun(null);
  };

  const handleDeleteRun = (runId: string) => {
    let nextRuns = currentBorehole.runs.filter((r) => r.id !== runId);
    nextRuns = nextRuns.map((r, idx) => ({ ...r, runNumber: idx + 1 }));
    const nextBorehole = {
      ...currentBorehole,
      runs: nextRuns,
    };
    updateBorehole(nextBorehole);
    try {
      syncCoreLogForAiTraining(nextBorehole, 'MANUAL_TRACE_SAVED');
    } catch {
      // Non-blocking telemetry
    }
  };

  // Strata Layer CRUD Handlers
  const handleAddStrataLayer = () => {
    const existing = [...(currentBorehole.strataLayers || [])].sort((a, b) => a.depthFrom - b.depthFrom);
    const last = existing[existing.length - 1];
    const depthFrom = last ? Number(last.depthTo.toFixed(2)) : 0.0;
    const depthTo = Number((depthFrom + 1.5).toFixed(2));
    const defaultPreset = existing.length === 0 ? FIELD_STRATA_PRESETS[0] : FIELD_STRATA_PRESETS[2];
    const nextLayer: StrataLayerRecord = {
      id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      depthFrom,
      depthTo,
      thickness: Number((depthTo - depthFrom).toFixed(2)),
      soilOrRockName: defaultPreset.name,
      visualDescription: defaultPreset.name,
      profileColor: defaultPreset.color,
      patternType: defaultPreset.pattern,
    };
    updateBorehole({
      ...currentBorehole,
      strataLayers: [...existing, nextLayer],
    });
  };

  const handleUpdateStrataLayer = (id: string, patch: Partial<StrataLayerRecord>) => {
    const next = (currentBorehole.strataLayers || [])
      .map((st) => {
        if (st.id !== id) return st;
        const merged: StrataLayerRecord = { ...st, ...patch };
        merged.thickness = Number(Math.max(0, (merged.depthTo || 0) - (merged.depthFrom || 0)).toFixed(2));
        return merged;
      })
      .sort((a, b) => a.depthFrom - b.depthFrom);
    updateBorehole({
      ...currentBorehole,
      strataLayers: next,
    });
  };

  const handleDeleteStrataLayer = (id: string) => {
    updateBorehole({
      ...currentBorehole,
      strataLayers: (currentBorehole.strataLayers || []).filter((st) => st.id !== id),
    });
  };

  // SPT & Sample Test CRUD Handlers
  const handleAddSptRecord = (category: 'DS' | 'UDS' | 'CR') => {
    const existing = [...(currentBorehole.sptTests || [])].sort((a, b) => a.depthM - b.depthM);
    const last = existing[existing.length - 1];
    const nextDepth = last ? Number((last.depthM + 1.5).toFixed(2)) : 1.5;

    let nextNumber = 'CR';
    if (category === 'DS') {
      const dsCount = existing.filter((s) => s.sampleCategory === 'DS').length;
      nextNumber = String(dsCount + 1);
    } else if (category === 'UDS') {
      const udsCount = existing.filter((s) => s.sampleCategory === 'UDS').length;
      nextNumber = `UDS-${udsCount + 1}`;
    }

    const nextTest: SptSampleRecord = {
      id: `spt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      depthM: nextDepth,
      sampleCategory: category,
      sampleNumber: nextNumber,
      sampleWeightKg: category === 'CR' ? null : 0.5,
      blows0to15: category === 'CR' ? null : 0,
      blows15to30: category === 'CR' ? null : 0,
      blows30to45: category === 'CR' ? null : 0,
      nValue: category === 'CR' ? null : 0,
      isRefusal: false,
      refusalNotation: '',
      corePiecesNote: category === 'CR' ? '(small pieces)' : '',
    };

    updateBorehole({
      ...currentBorehole,
      includeSpt: true,
      sptTests: [...existing, nextTest].sort((a, b) => a.depthM - b.depthM),
    });
  };

  const handleUpdateSptRecord = (id: string, patch: Partial<SptSampleRecord>) => {
    const next = (currentBorehole.sptTests || [])
      .map((sp) => {
        if (sp.id !== id) return sp;
        const merged: SptSampleRecord = { ...sp, ...patch };
        if (merged.sampleCategory === 'CR') {
          merged.nValue = null;
          merged.isRefusal = false;
        } else {
          merged.nValue = calculateSptNValue(merged.blows15to30, merged.blows30to45, merged.isRefusal);
        }
        return merged;
      })
      .sort((a, b) => a.depthM - b.depthM);
    updateBorehole({
      ...currentBorehole,
      sptTests: next,
    });
  };

  const handleDeleteSptRecord = (id: string) => {
    updateBorehole({
      ...currentBorehole,
      sptTests: (currentBorehole.sptTests || []).filter((sp) => sp.id !== id),
    });
  };

  // Add / Edit Photo helpers
  const handleOpenAddPhoto = () => {
    const runs = currentBorehole.runs || [];
    const lastRun = runs[runs.length - 1];
    const newFrom = lastRun ? Math.max(0, lastRun.depthTo - 6.0) : 0.0;
    const newTo = lastRun ? lastRun.depthTo : 6.0;

    const newPhoto: CoreBoxPhotoRecord = {
      id: `photo-${Date.now()}`,
      boxNumber: (currentBorehole.photos?.length || 0) + 1,
      depthFrom: parseFloat(newFrom.toFixed(2)),
      depthTo: parseFloat(newTo.toFixed(2)),
      photoUrl: '',
      photoTitle: `Core Box #${(currentBorehole.photos?.length || 0) + 1} (${newFrom.toFixed(1)}m - ${newTo.toFixed(1)}m)`,
      takenAt: new Date().toISOString().split('T')[0],
      condition: 'Wet',
      notes: 'Clear photography under diffused lighting',
    };
    setEditingPhoto(newPhoto);
    setIsPhotoModalOpen(true);
  };

  const handleSavePhoto = (photo: CoreBoxPhotoRecord) => {
    const existingIndex = (currentBorehole.photos || []).findIndex((p) => p.id === photo.id);
    let nextPhotos = [...(currentBorehole.photos || [])];
    if (existingIndex >= 0) {
      nextPhotos[existingIndex] = photo;
    } else {
      nextPhotos.push(photo);
    }
    const nextBorehole = {
      ...currentBorehole,
      photos: nextPhotos,
    };
    updateBorehole(nextBorehole);
    try {
      syncCoreLogForAiTraining(nextBorehole, 'MANUAL_TRACE_SAVED');
    } catch {
      // Non-blocking telemetry
    }
    setIsPhotoModalOpen(false);
    setEditingPhoto(null);
  };

  const handleDeletePhoto = (photoId: string) => {
    const nextPhotos = (currentBorehole.photos || []).filter((p) => p.id !== photoId);
    updateBorehole({
      ...currentBorehole,
      photos: nextPhotos,
    });
  };

  // Signature canvas handlers
  const startDrawingSig = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    setIsDrawingSig(true);
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const drawSig = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingSig) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawingSig = () => {
    setIsDrawingSig(false);
  };

  const clearSigCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const saveSigCanvasToRole = (role: 'contractor' | 'pmc' | 'client') => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const today = new Date().toISOString().split('T')[0];
    const signOff = { ...currentBorehole.signOff };
    if (role === 'contractor') {
      signOff.contractorSignature = dataUrl;
      signOff.contractorDate = today;
    } else if (role === 'pmc') {
      signOff.pmcSignature = dataUrl;
      signOff.pmcDate = today;
    } else {
      signOff.clientSignature = dataUrl;
      signOff.clientDate = today;
    }
    updateBorehole({ ...currentBorehole, signOff });
    setActiveSigRole(null);
  };

  // Apply active geologist profile signature if available
  const applyActiveGeologistSignature = (role: 'contractor' | 'pmc' | 'client') => {
    if (!activeGeologistProfile) return;
    const today = new Date().toISOString().split('T')[0];
    const signOff = { ...currentBorehole.signOff };
    const sigUrl = activeGeologistProfile.pngSignatureDataUrl;
    if (role === 'contractor') {
      signOff.contractorName = activeGeologistProfile.name;
      signOff.contractorDesignation = activeGeologistProfile.designation || signOff.contractorDesignation;
      if (sigUrl) {
        signOff.contractorSignature = sigUrl;
      }
      signOff.contractorDate = today;
    } else if (role === 'pmc') {
      signOff.pmcName = activeGeologistProfile.name;
      signOff.pmcDesignation = activeGeologistProfile.designation || signOff.pmcDesignation;
      if (sigUrl) {
        signOff.pmcSignature = sigUrl;
      }
      signOff.pmcDate = today;
    } else {
      signOff.clientName = activeGeologistProfile.name;
      signOff.clientDesignation = activeGeologistProfile.designation || signOff.clientDesignation;
      if (sigUrl) {
        signOff.clientSignature = sigUrl;
      }
      signOff.clientDate = today;
    }
    updateBorehole({ ...currentBorehole, signOff });
  };

  return (
    <div className="relative flex flex-col h-[100dvh] max-h-[100dvh] w-screen min-h-0 min-w-0 overflow-hidden bg-slate-950 text-slate-100 font-sans select-none">
      {/* Background Graphic Watermark with minute opacity */}
      <EswaAppBackgroundWatermark visible={true} showLogoWatermark={true} />

      {/* Top Header Bar */}
      <header
        className="relative z-20 h-14 px-4 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 flex items-center justify-between shrink-0 shadow-lg"
        style={{ borderColor: palette.primaryHex + '40' }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (isReportOpen) {
                setIsReportOpen(false);
                return;
              }
              if (isStorageCenterOpen) {
                setIsStorageCenterOpen(false);
                return;
              }
              const prevTab = tabHistoryRef.current.pop();
              if (prevTab && prevTab !== activeTab) {
                isPoppingTabRef.current = true;
                setActiveTab(prevTab);
                return;
              }
              onBackToMain();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-all cursor-pointer shadow-xs active:scale-95"
            title="Return to previous tab or window"
          >
            <ArrowLeft className="w-4 h-4 text-orange-400" />
            <span>Back</span>
          </button>

          <div className="h-5 w-px bg-slate-700" />

          {/* Borehole Picker */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-slate-300 uppercase tracking-wider hidden sm:inline">Hole:</span>
            <div className="relative">
              <select
                value={currentBorehole.id}
                onChange={(e) => handleSelectBorehole(e.target.value)}
                className="pl-3 pr-8 py-1 rounded-lg text-xs font-mono font-black bg-slate-800 text-slate-100 border border-slate-700 cursor-pointer appearance-none shadow-xs focus:border-orange-500 focus:outline-hidden"
              >
                {(boreholes.length > 0 ? boreholes : [currentBorehole]).map((b) => (
                  <option key={b.id} value={b.id} className="text-slate-100 bg-slate-900 font-bold">
                    {b.boreholeId || 'BH-01'} ({b.chainageLabel || b.projectName || 'Log'})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={handleOpenCreateBorehole}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-300 shadow-xs transition-all cursor-pointer active:scale-95"
              title="Create New Borehole Log"
            >
              <Plus className="w-3.5 h-3.5 text-slate-950" />
              <span className="font-extrabold">Create Hole</span>
            </button>

            <button
              type="button"
              onClick={handleLoadPhotoBorelog2}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-400 shadow-xs transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
              title="Load exact 40.3m Field Borelog #2 from reference photo with 19 SPT tests, N-value graph & Core CRR/RQD"
            >
              <span>⭐️ Photo Borelog #2 (SPT)</span>
            </button>

            <button
              type="button"
              onClick={() => setIsStorageCenterOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-black bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 shadow-xs transition-all cursor-pointer active:scale-95"
              title="Access already logged boreholes, inspection details, backups, and storage"
            >
              <Database className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Data &amp; Storage</span>
              <span className="bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded-full font-mono text-[10px] font-black border border-amber-300">
                {boreholes.length}
              </span>
            </button>

            {/* Industry Mode Identifier Badge */}
            <div
              className={`hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-black border ${
                activeIndustryMode === 'MINING'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                  : activeIndustryMode === 'TBM'
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                  : activeIndustryMode === 'SURFACE_MAPPING'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-orange-500/20 text-orange-300 border-orange-500/50'
              }`}
            >
              <span>
                {activeIndustryMode === 'MINING'
                  ? 'MINING DDH'
                  : activeIndustryMode === 'TBM'
                  ? 'TBM PROBE'
                  : activeIndustryMode === 'SURFACE_MAPPING'
                  ? 'SURFACE MAPPING'
                  : 'NATM CIVIL'}
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-300 font-bold">
            <span>&bull;</span>
            <span className="font-bold text-slate-200 truncate max-w-[200px]">
              {currentBorehole.projectName}
            </span>
            {currentBorehole.chainageLabel && (
              <span className="font-mono font-bold bg-slate-800 text-slate-200 px-1.5 py-0.5 rounded text-[11px] border border-slate-700">
                {currentBorehole.chainageLabel}
              </span>
            )}
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2">
          {/* Quick Active Geologist Indicator */}
          {activeGeologistProfile && (
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-emerald-950/80 text-emerald-300 border border-emerald-500/50 font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>[{activeGeologistProfile.role}]</span>
              <span className="truncate max-w-[100px]">{activeGeologistProfile.name}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenAddRun}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white border border-orange-400 shadow-sm transition-all cursor-pointer active:scale-95"
            title="Add next core run"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>Add Core Run</span>
          </button>

          <button
            type="button"
            onClick={() => setIsReportOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
            title="Preview & Export 17-Column Field Borelog Report (IS 1892 Standard with SPT & Core Runs)"
          >
            <Printer className="w-4 h-4 text-slate-950" />
            <span className="font-extrabold">{isSptEnabled ? 'Field Borelog Report (17-Col SPT)' : 'Field Borelog / Core Report'}</span>
          </button>
        </div>
      </header>

      {/* Geotechnical Summary Metrics Strip */}
      <div className="relative z-20 bg-slate-900 border-b border-slate-800 px-4 py-2 shrink-0 flex items-center justify-between gap-3 overflow-x-auto text-xs text-slate-300">
        <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase font-sans font-bold text-[10.5px]">Depth</span>
            <span className="font-black text-slate-100 text-sm">{summary.totalDrilledDepth.toFixed(2)} m</span>
          </div>

          <span className="text-slate-700">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase font-sans font-bold text-[10.5px]">
              {isSptEnabled ? 'Strata' : 'Runs'}
            </span>
            <span className="font-black text-slate-100">
              {isSptEnabled ? summary.strataCount : summary.runCount}
            </span>
          </div>

          {isSptEnabled && (
            <>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 uppercase font-sans font-bold text-[10.5px]">SPT</span>
                <span className="font-black text-amber-400">
                  {summary.sptCount} ({summary.maxNValue !== null ? `Max N=${summary.maxNValue}` : 'No N'}
                  {summary.averageNValue !== null ? ` / Avg ${summary.averageNValue}` : ''})
                </span>
              </div>
            </>
          )}

          <span className="text-slate-700">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase font-sans font-bold text-[10.5px]">CRR</span>
            <span className="font-black text-emerald-400">{summary.averageTcr.toFixed(1)}%</span>
          </div>

          <span className="text-slate-700">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase font-sans font-bold text-[10.5px]">RQD</span>
            <span className="font-black text-sky-400">{summary.averageRqd.toFixed(1)}%</span>
            <span className={`text-[10px] font-sans font-bold ${rqdBadge.text}`}>({summary.overallRqdRating})</span>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg shrink-0 border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('metadata')}
            className={`px-3 py-1 rounded-md text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'metadata'
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-semibold'
            }`}
          >
            Hole Details &amp; Setup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('runs')}
            className={`px-3 py-1 rounded-md text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'runs'
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-semibold'
            }`}
          >
            {isSptEnabled
              ? `Field Borelog (${(currentBorehole.strataLayers?.length || 0) + (currentBorehole.sptTests?.length || 0) + currentBorehole.runs.length})`
              : `Core & Strata Log (${currentBorehole.runs.length + (currentBorehole.strataLayers?.length || 0)})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('visual')}
            className={`px-3 py-1 rounded-md text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'visual'
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-semibold'
            }`}
          >
            {isSptEnabled ? 'Visual Field Borelog' : 'Visual Core Strip'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('photos')}
            className={`px-3 py-1 rounded-md text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'photos'
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-semibold'
            }`}
          >
            Core Box Photos ({currentBorehole.photos?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('signoff')}
            className={`px-3 py-1 rounded-md text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'signoff'
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-semibold'
            }`}
          >
            Sign-Off
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('storage')}
            className={`px-3 py-1 rounded-md text-xs transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'storage'
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-semibold'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Data &amp; Storage ({boreholes.length})</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Body */}
      <main className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-5 no-scrollbar text-slate-100">
        {/* TAB 1: LOGGING WORKSPACE (CORE DRILLING + OPTIONAL STRATA & SPT) */}
        {activeTab === 'runs' && (
          <div className="space-y-4 max-w-[1600px] mx-auto text-slate-100">
            {/* Toolbar Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3">
              <div>
                <h2 className="text-base font-black text-slate-100 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                  <span>
                    {activeIndustryMode === 'MINING'
                      ? 'Underground Exploration Diamond Core Log'
                      : activeIndustryMode === 'TBM'
                      ? 'TBM Probe & Geotechnical Core Log'
                      : isSptEnabled
                      ? 'Unified Field Borelog (Soil Strata · SPT Blows · Core Drilling)'
                      : 'Geotechnical Core Logging (Core Drilling CRR/RQD · Lithology Strata)'}
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isSptEnabled
                    ? 'SPT workflow enabled: N-Value auto-computes from (15–30 cm) + (30–45 cm) blows and plots live alongside Core CRR/RQD.'
                    : 'Core drilling workflow active (SPT hidden). Enable SPT anytime if soil penetration tests and N-value charts are required.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Optional SPT Mode Toggle Switch */}
                <button
                  type="button"
                  onClick={() => handleToggleSptMode(!isSptEnabled)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isSptEnabled
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 hover:bg-amber-500/30 ring-1 ring-amber-400/40'
                      : 'bg-amber-950/30 text-amber-300 border-amber-500/50 hover:bg-amber-900/40'
                  }`}
                  title="SPT (IS 1892 Standard): Toggle ON to log SPT blow counts (0-15/15-30/30-45cm), DS/UDS samples, and export the 17-column Field Borelog."
                >
                  <span className={`w-2 h-2 rounded-full ${isSptEnabled ? 'bg-amber-400 animate-pulse' : 'bg-slate-500'}`} />
                  <span>{isSptEnabled ? 'SPT Active (IS 1892 ✓)' : '+ Enable SPT Logging'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleLoadPhotoBorelog2}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-300 shadow-xs cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
                  title="Load exact 40.3m Field Borelog #2 from reference photo (19 SPT tests, N-value curve, Core runs)"
                >
                  <span>⭐️ Photo Borelog #2 (SPT)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadFieldBorelogSample()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                  title={isSptEnabled ? 'Load 65m Himalayan SPT + Core sample (BH-HIM-65-SPT)' : 'Load 60–80m Himalayan multi-strata diamond core sample'}
                >
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isSptEnabled ? 'Load 65m SPT Sample' : 'Load 60–80m Sample'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddStrataLayer}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Strata</span>
                </button>

                {isSptEnabled && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAddSptRecord('DS')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add SPT (DS)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddSptRecord('UDS')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add UDS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddSptRecord('CR')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add CR Note</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleOpenAddRun}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Core Run #{currentBorehole.runs.length + 1}</span>
                </button>
              </div>
            </div>

            {/* MINING LIVE COMPOSITOR BANNER */}
            {activeIndustryMode === 'MINING' && oreComposite && (
              <div className="bg-amber-950/60 border border-amber-500/60 p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 text-slate-100">
                <div className="flex items-center gap-3">
                  <div className="px-2.5 py-1.5 bg-amber-500 text-slate-950 font-black text-xs rounded-lg uppercase tracking-wider flex items-center gap-1.5 border border-amber-400">
                    <Flame className="w-4 h-4 text-slate-950" />
                    <span>Ore Intercept Compositor</span>
                  </div>
                  <div>
                    <div className="text-sm font-black text-amber-300 font-mono tabular-nums">
                      {oreComposite.length.toFixed(1)}m @ {oreComposite.weightedGrade} {oreComposite.unit} (From {oreComposite.from.toFixed(2)}m to {oreComposite.to.toFixed(2)}m)
                    </div>
                    <div className="text-[11px] text-slate-300 font-bold">
                      Primary Lode: <strong className="text-white font-black">{oreComposite.lodeName}</strong> · Cut-Off: {oreComposite.cutoff} · Accumulation: {oreComposite.accumulation} m·g/t
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TBM PROBE HAZARD BANNER */}
            {activeIndustryMode === 'TBM' && tbmProbeSummary && (
              <div className="bg-indigo-950/60 border border-indigo-500/60 p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 text-slate-100">
                <div className="flex items-center gap-3">
                  <div className="px-2.5 py-1.5 bg-indigo-600 text-white font-black text-xs rounded-lg uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-white" />
                    <span>Ahead Probe Hazard Profile</span>
                  </div>
                  <div className="text-sm font-black text-indigo-300 font-mono tabular-nums">
                    {tbmProbeSummary.totalAhead}m Ahead of Cutterhead · Mean RQD: {tbmProbeSummary.avgRqd}%
                  </div>
                </div>
              </div>
            )}

            {/* SPLIT CONSOLE: LEFT TABLES (7/8 COLS) + RIGHT STICKY LIVE CHART (5/4 COLS) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
                {/* SECTION A: SOIL PROFILE & VISUAL STRATA TABLE (when SPT off, displays below Core Runs via flex order) */}
                <div className={`bg-slate-900 border border-slate-800 rounded-xl overflow-hidden ${isSptEnabled ? 'order-1' : 'order-3'}`}>
                  <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-100">
                        {isSptEnabled ? 'A.' : 'B.'} Soil / Lithology Strata Profile ({(currentBorehole.strataLayers || []).length})
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {isSptEnabled
                          ? 'Depth from GL, auto-calculated layer thickness, hatch symbol & visual strata classification.'
                          : 'Optional overburden/lithology horizon boundaries (core runs auto-plot if left blank).'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddStrataLayer}
                      className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Layer</span>
                    </button>
                  </div>

                  {(currentBorehole.strataLayers || []).length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400">
                      No strata layers defined yet. Click <strong className="text-sky-300">Add Layer</strong> or load the 40.3m sample.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-950/70 text-slate-400 uppercase font-bold text-[10px] border-b border-slate-800">
                            <th className="py-2 px-2.5 w-20 text-center">From (m)</th>
                            <th className="py-2 px-2.5 w-20 text-center">To (m)</th>
                            <th className="py-2 px-2.5 w-20 text-center">Thk (m)</th>
                            <th className="py-2 px-2.5 w-44">Strata / Hatch</th>
                            <th className="py-2 px-2.5">Visual Description of Strata</th>
                            <th className="py-2 px-2.5 w-10 text-right">Del</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {(currentBorehole.strataLayers || []).map((st) => (
                            <tr
                              key={st.id}
                              onClick={() => setSelectedDepthM(st.depthTo)}
                              className={`transition-colors ${
                                selectedDepthM === st.depthTo ? 'bg-amber-950/20' : 'hover:bg-slate-800/30'
                              }`}
                            >
                              <td className="p-1.5">
                                <input
                                  type="number"
                                  step="0.1"
                                  value={st.depthFrom}
                                  onChange={(e) =>
                                    handleUpdateStrataLayer(st.id, { depthFrom: parseFloat(e.target.value) || 0 })
                                  }
                                  className="w-full px-2 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums text-center focus:border-amber-400 focus:outline-hidden"
                                />
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="number"
                                  step="0.1"
                                  value={st.depthTo}
                                  onChange={(e) =>
                                    handleUpdateStrataLayer(st.id, { depthTo: parseFloat(e.target.value) || 0 })
                                  }
                                  className="w-full px-2 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums text-center focus:border-amber-400 focus:outline-hidden"
                                />
                              </td>
                              <td className="p-1.5 text-center font-mono tabular-nums font-bold text-slate-300">
                                {st.thickness.toFixed(2)}
                              </td>
                              <td className="p-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="w-3.5 h-5 rounded-xs border border-slate-600 shrink-0"
                                    style={{ backgroundColor: st.profileColor }}
                                    title={`Pattern: ${st.patternType}`}
                                  />
                                  <select
                                    value={
                                      FIELD_STRATA_PRESETS.some((p) => p.name === st.soilOrRockName)
                                        ? st.soilOrRockName
                                        : 'Custom'
                                    }
                                    onChange={(e) => {
                                      const preset = FIELD_STRATA_PRESETS.find((p) => p.name === e.target.value);
                                      if (preset) {
                                        handleUpdateStrataLayer(st.id, {
                                          soilOrRockName: preset.name,
                                          visualDescription:
                                            !st.visualDescription || st.visualDescription === st.soilOrRockName
                                              ? preset.name
                                              : st.visualDescription,
                                          profileColor: preset.color,
                                          patternType: preset.pattern,
                                        });
                                      }
                                    }}
                                    className="w-full px-1.5 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-semibold focus:border-amber-400 focus:outline-hidden"
                                  >
                                    {FIELD_STRATA_PRESETS.map((p) => (
                                      <option key={p.name} value={p.name}>
                                        {p.name}
                                      </option>
                                    ))}
                                    <option value="Custom">Custom Strata</option>
                                  </select>
                                </div>
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  value={st.visualDescription}
                                  onChange={(e) =>
                                    handleUpdateStrataLayer(st.id, {
                                      visualDescription: e.target.value,
                                      soilOrRockName: st.soilOrRockName || e.target.value,
                                    })
                                  }
                                  placeholder="Visual classification of strata..."
                                  className="w-full px-2 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 focus:border-amber-400 focus:outline-hidden"
                                />
                              </td>
                              <td className="p-1.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStrataLayer(st.id)}
                                  className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-950/50 cursor-pointer"
                                  title="Delete strata layer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* SECTION B: SPT DETAILS, SAMPLES (DS/UDS/CR) & WEIGHT */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden order-2">
                  <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-100 flex items-center gap-2">
                        <span>B. Sample Details &amp; SPT Schedule {isSptEnabled ? `(${(currentBorehole.sptTests || []).length})` : '(Disabled)'}</span>
                        {!isSptEnabled && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-400 text-slate-950 font-black">
                            Optional (IS 1892)
                          </span>
                        )}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {isSptEnabled
                          ? 'Enter Sample No., Weight (Kgm), Blows (0-15 / 15-30 / 30-45 Cm). N-Value auto-sums (15-30 + 30-45).'
                          : 'SPT blow counts, N-value calculations and UDS/DS sample details for the 17-column Field Borelog Report.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddSptRecord('DS')}
                        className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                        title="Add Disturbed Sample & SPT Blow Counts"
                      >
                        <Plus className="w-3 h-3" />
                        <span>+DS</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSptRecord('UDS')}
                        className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                        title="Add Undisturbed Sample (Shelby Tube)"
                      >
                        <Plus className="w-3 h-3" />
                        <span>+UDS</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSptRecord('CR')}
                        className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                        title="Add Core Recovery Note"
                      >
                        <Plus className="w-3 h-3" />
                        <span>+CR</span>
                      </button>
                    </div>
                  </div>

                  {!isSptEnabled ? (
                    <div className="p-6 text-center bg-slate-950/40 space-y-3">
                      <p className="text-xs text-slate-300 max-w-lg mx-auto">
                        Looking for <strong>SPT (Standard Penetration Test)</strong>?
                        Enable SPT on this borehole to enter blow counts (0–15 cm, 15–30 cm, 30–45 cm), auto-sum N-values, and generate the <strong>17-column IS 1892 Field Borelog Report</strong>.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleSptMode(true)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 transition-all cursor-pointer shadow-xs active:scale-95"
                        >
                          ✓ Enable SPT on This Borehole
                        </button>
                        <button
                          type="button"
                          onClick={handleLoadPhotoBorelog2}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 transition-all cursor-pointer active:scale-95"
                        >
                          ⭐️ Load Photo Borehole #2 (19 SPT Tests)
                        </button>
                      </div>
                    </div>
                  ) : (currentBorehole.sptTests || []).length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400">
                      No SPT tests or samples recorded yet. Click <strong className="text-amber-300">+DS</strong>,{' '}
                      <strong className="text-emerald-300">+UDS</strong>, or <strong className="text-slate-200">+CR</strong> above.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-950/70 text-slate-400 uppercase font-bold text-[10px] border-b border-slate-800">
                            <th className="py-2 px-2 w-16 text-center">Type</th>
                            <th className="py-2 px-2 w-16 text-center">No.</th>
                            <th className="py-2 px-2 w-20 text-center">Depth (m)</th>
                            <th className="py-2 px-2 w-20 text-center">Wt (Kgm)</th>
                            <th className="py-2 px-2 w-16 text-center">0-15cm</th>
                            <th className="py-2 px-2 w-16 text-center">15-30</th>
                            <th className="py-2 px-2 w-16 text-center">30-45</th>
                            <th className="py-2 px-2 w-16 text-center text-amber-400">N-Val</th>
                            <th className="py-2 px-2">Refusal / Rebound / CR Pieces Note</th>
                            <th className="py-2 px-2 w-9 text-right">Del</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {(currentBorehole.sptTests || []).map((sp) => {
                            const computedN =
                              sp.nValue ?? calculateSptNValue(sp.blows15to30, sp.blows30to45, sp.isRefusal);
                            return (
                              <tr
                                key={sp.id}
                                onClick={() => setSelectedDepthM(sp.depthM)}
                                className={`transition-colors ${
                                  selectedDepthM === sp.depthM ? 'bg-amber-950/25' : 'hover:bg-slate-800/30'
                                }`}
                              >
                                <td className="p-1">
                                  <select
                                    value={sp.sampleCategory}
                                    onChange={(e) =>
                                      handleUpdateSptRecord(sp.id, {
                                        sampleCategory: e.target.value as SptSampleRecord['sampleCategory'],
                                      })
                                    }
                                    className="w-full px-1 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold text-center focus:border-amber-400 focus:outline-hidden"
                                  >
                                    <option value="DS">DS</option>
                                    <option value="UDS">UDS</option>
                                    <option value="CR">CR</option>
                                  </select>
                                </td>
                                <td className="p-1">
                                  <input
                                    type="text"
                                    value={sp.sampleNumber}
                                    onChange={(e) => handleUpdateSptRecord(sp.id, { sampleNumber: e.target.value })}
                                    className="w-full px-1.5 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums text-center focus:border-amber-400 focus:outline-hidden"
                                  />
                                </td>
                                <td className="p-1">
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={sp.depthM}
                                    onChange={(e) =>
                                      handleUpdateSptRecord(sp.id, { depthM: parseFloat(e.target.value) || 0 })
                                    }
                                    className="w-full px-1.5 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums font-bold text-center focus:border-amber-400 focus:outline-hidden"
                                  />
                                </td>
                                <td className="p-1">
                                  <input
                                    type="number"
                                    step="0.001"
                                    value={sp.sampleWeightKg ?? ''}
                                    onChange={(e) =>
                                      handleUpdateSptRecord(sp.id, {
                                        sampleWeightKg: e.target.value === '' ? null : parseFloat(e.target.value),
                                      })
                                    }
                                    placeholder="-"
                                    className="w-full px-1.5 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums text-center placeholder:text-slate-600 focus:border-amber-400 focus:outline-hidden"
                                  />
                                </td>

                                {sp.sampleCategory === 'CR' ? (
                                  <>
                                    <td colSpan={4} className="p-1 text-center font-mono text-slate-500 text-[11px]">
                                      Core Run Breakdown (Non-SPT)
                                    </td>
                                    <td className="p-1">
                                      <input
                                        type="text"
                                        value={sp.corePiecesNote || ''}
                                        onChange={(e) => handleUpdateSptRecord(sp.id, { corePiecesNote: e.target.value })}
                                        placeholder="e.g. (23cm, 7.5cm, 8cm, 6.5cm)"
                                        className="w-full px-2 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono text-[11px] focus:border-amber-400 focus:outline-hidden"
                                      />
                                    </td>
                                  </>
                                ) : sp.isRefusal ? (
                                  <>
                                    <td colSpan={3} className="p-1 text-center font-mono text-rose-300 font-bold text-[11px]">
                                      Rebound / Refusal
                                    </td>
                                    <td className="p-1 text-center font-mono font-black text-rose-400">REF</td>
                                    <td className="p-1">
                                      <div className="flex items-center gap-1.5">
                                        <label className="flex items-center gap-1 text-[10px] font-bold text-rose-300 shrink-0 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={Boolean(sp.isRefusal)}
                                            onChange={(e) =>
                                              handleUpdateSptRecord(sp.id, { isRefusal: e.target.checked })
                                            }
                                          />
                                          Ref
                                        </label>
                                        <input
                                          type="text"
                                          value={sp.refusalNotation || ''}
                                          onChange={(e) =>
                                            handleUpdateSptRecord(sp.id, { refusalNotation: e.target.value })
                                          }
                                          placeholder="e.g. 55/6.5cm rebound"
                                          className="w-full px-2 py-1 rounded border border-rose-500/50 bg-slate-950 text-rose-200 font-mono text-[11px] focus:border-rose-400 focus:outline-hidden"
                                        />
                                      </div>
                                    </td>
                                  </>
                                ) : (
                                  <>
                                    <td className="p-1">
                                      <input
                                        type="number"
                                        value={sp.blows0to15 ?? ''}
                                        onChange={(e) =>
                                          handleUpdateSptRecord(sp.id, {
                                            blows0to15: e.target.value === '' ? null : parseInt(e.target.value, 10),
                                          })
                                        }
                                        placeholder="-"
                                        className="w-full px-1 py-1 rounded border border-slate-700 bg-slate-950 text-slate-300 font-mono tabular-nums text-center focus:border-amber-400 focus:outline-hidden"
                                      />
                                    </td>
                                    <td className="p-1">
                                      <input
                                        type="number"
                                        value={sp.blows15to30 ?? ''}
                                        onChange={(e) =>
                                          handleUpdateSptRecord(sp.id, {
                                            blows15to30: e.target.value === '' ? null : parseInt(e.target.value, 10),
                                          })
                                        }
                                        placeholder="-"
                                        className="w-full px-1 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums font-bold text-center focus:border-amber-400 focus:outline-hidden"
                                      />
                                    </td>
                                    <td className="p-1">
                                      <input
                                        type="number"
                                        value={sp.blows30to45 ?? ''}
                                        onChange={(e) =>
                                          handleUpdateSptRecord(sp.id, {
                                            blows30to45: e.target.value === '' ? null : parseInt(e.target.value, 10),
                                          })
                                        }
                                        placeholder="-"
                                        className="w-full px-1 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums font-bold text-center focus:border-amber-400 focus:outline-hidden"
                                      />
                                    </td>
                                    <td className="p-1 text-center font-mono tabular-nums font-black text-amber-400">
                                      {computedN !== null ? computedN : '—'}
                                    </td>
                                    <td className="p-1">
                                      <div className="flex items-center gap-2">
                                        <label className="flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-rose-300 cursor-pointer shrink-0">
                                          <input
                                            type="checkbox"
                                            checked={Boolean(sp.isRefusal)}
                                            onChange={(e) =>
                                              handleUpdateSptRecord(sp.id, {
                                                isRefusal: e.target.checked,
                                                refusalNotation:
                                                  e.target.checked && !sp.refusalNotation ? '50/5cm rebound' : sp.refusalNotation,
                                              })
                                            }
                                          />
                                          Refusal
                                        </label>
                                        <input
                                          type="text"
                                          value={sp.remarks || ''}
                                          onChange={(e) => handleUpdateSptRecord(sp.id, { remarks: e.target.value })}
                                          placeholder="Optional note..."
                                          className="w-full px-1.5 py-1 rounded border border-slate-800 bg-slate-950 text-slate-300 text-[11px] placeholder:text-slate-600 focus:border-amber-400 focus:outline-hidden"
                                        />
                                      </div>
                                    </td>
                                  </>
                                )}

                                <td className="p-1 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSptRecord(sp.id)}
                                    className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-950/50 cursor-pointer"
                                    title="Delete SPT/Sample row"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* SECTION C: CORE DRILLING RUNS (RUN FROM-TO, CRR %, R.Q.D %) */}
                <div className={`bg-slate-900 border border-slate-800 rounded-xl overflow-hidden ${isSptEnabled ? 'order-3' : 'order-1'}`}>
                  <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-100">
                        {isSptEnabled ? 'C.' : 'A.'} Core Drilling Runs — CRR (%) &amp; R.Q.D (%) ({currentBorehole.runs.length})
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Run From–To depth intervals, Core Recovery Ratio (CRR %), and Rock Quality Designation (R.Q.D %).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenAddRun}
                      className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-black bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Run #{currentBorehole.runs.length + 1}</span>
                    </button>
                  </div>

                  {currentBorehole.runs.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400">
                      No diamond core runs recorded yet. Click <strong className="text-amber-300">Add Run</strong> when rock coring starts.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs text-slate-200">
                        <thead>
                          <tr className="bg-slate-950/70 text-slate-400 font-bold uppercase text-[10px] border-b border-slate-800">
                            <th className="py-2 px-2.5 text-center w-10">Run</th>
                            <th className="py-2 px-2.5 text-center">From (m)</th>
                            <th className="py-2 px-2.5 text-center">To (m)</th>
                            <th className="py-2 px-2.5 text-center">Len (m)</th>
                            <th className="py-2 px-2.5 text-center">Rock / Lithology</th>
                            {activeIndustryMode === 'MINING' ? (
                              <>
                                <th className="py-2 px-2.5 text-center">Sample / QAQC</th>
                                <th className="py-2 px-2.5 text-center">Assay</th>
                                <th className="py-2 px-2.5 text-center">RQD %</th>
                              </>
                            ) : activeIndustryMode === 'TBM' ? (
                              <>
                                <th className="py-2 px-2.5 text-center">CRR %</th>
                                <th className="py-2 px-2.5 text-center">R.Q.D %</th>
                                <th className="py-2 px-2.5">Hazard / UCS</th>
                              </>
                            ) : (
                              <>
                                <th className="py-2 px-2.5 text-center">CRR (%)</th>
                                <th className="py-2 px-2.5 text-center">R.Q.D (%)</th>
                                <th className="py-2 px-2.5 text-center">Wth/Str</th>
                                <th className="py-2 px-2.5 text-center">Box</th>
                                <th className="py-2 px-2.5">Core Pieces / Notes</th>
                              </>
                            )}
                            <th className="py-2 px-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                          {currentBorehole.runs.map((run) => (
                            <tr
                              key={run.id}
                              onClick={() => setSelectedDepthM(run.depthTo)}
                              className={`transition-colors ${
                                selectedDepthM === run.depthTo ? 'bg-amber-950/20' : 'hover:bg-slate-800/40'
                              }`}
                            >
                              <td className="py-2 px-2.5 text-center font-bold text-slate-200">{run.runNumber}</td>
                              <td className="py-2 px-2.5 text-center font-bold text-slate-200">{run.depthFrom.toFixed(2)}</td>
                              <td className="py-2 px-2.5 text-center font-bold text-slate-200">{run.depthTo.toFixed(2)}</td>
                              <td className="py-2 px-2.5 text-center text-slate-300">{run.runLength.toFixed(2)}</td>
                              <td className="py-2 px-2.5 text-center font-sans">
                                <span className="font-semibold text-slate-100">{run.lithology}</span>
                              </td>
                              {activeIndustryMode === 'MINING' ? (
                                <>
                                  <td className="py-2 px-2.5 text-center text-slate-300">
                                    {run.discontinuitiesDescription?.match(/Sample ID:\s*([A-Za-z0-9-]+)/)?.[1] || `#${run.runNumber}`}
                                  </td>
                                  <td className="py-2 px-2.5 text-center font-bold text-amber-300">{run.assayGrade || '—'}</td>
                                  <td className="py-2 px-2.5 text-center font-bold text-sky-300">{run.rqdPercent.toFixed(1)}%</td>
                                </>
                              ) : activeIndustryMode === 'TBM' ? (
                                <>
                                  <td className="py-2 px-2.5 text-center font-bold text-emerald-400">{run.tcrPercent.toFixed(1)}%</td>
                                  <td className="py-2 px-2.5 text-center font-bold text-sky-300">{run.rqdPercent.toFixed(1)}%</td>
                                  <td className="py-2 px-2.5 font-sans text-slate-300 truncate max-w-[180px]">
                                    {run.discontinuitiesDescription || run.remarks || '—'}
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td className="py-2 px-2.5 text-center font-bold text-emerald-400">
                                    {run.tcrPercent.toFixed(2)}
                                  </td>
                                  <td className="py-2 px-2.5 text-center font-bold text-sky-300">
                                    {run.rqdPercent.toFixed(2)}
                                  </td>
                                  <td className="py-2 px-2.5 text-center text-slate-300">
                                    {run.weathering}/{run.strengthGrade}
                                  </td>
                                  <td className="py-2 px-2.5 text-center text-slate-300">#{run.coreBoxNumber}</td>
                                  <td className="py-2 px-2.5 font-sans text-slate-300 max-w-[180px] truncate">
                                    {run.discontinuitiesDescription || run.remarks || '—'}
                                  </td>
                                </>
                              )}
                              <td className="py-2 px-2.5 text-right font-sans">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingRun(run);
                                      setIsRunModalOpen(true);
                                    }}
                                    className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-amber-400 cursor-pointer"
                                    title="Edit Run"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteRun(run.id);
                                    }}
                                    className="p-1 rounded hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 cursor-pointer"
                                    title="Delete Run"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* STICKY RIGHT COLUMN: LIVE SYNCHRONIZED BORELOG STRIP */}
              <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-0">
                <FieldBorelogGraphicColumn
                  borehole={currentBorehole}
                  detailed={false}
                  showSpt={isSptEnabled}
                  selectedDepthM={selectedDepthM}
                  onSelectDepth={setSelectedDepthM}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FULL VISUAL STRIP LOG */}
        {activeTab === 'visual' && (
          <div className="space-y-4 max-w-6xl mx-auto text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-slate-100">
                  {isSptEnabled ? 'Visual Field Borelog & Stratigraphy Column' : 'Visual Core Strip Log & Stratigraphy Column'}
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  {isSptEnabled
                    ? 'Continuous depth-aligned soil profile, visual strata descriptions, SPT N-value curve (0–100), and CRR / RQD bars.'
                    : 'Continuous depth-aligned lithology column, weathering/rock descriptions, and CRR / RQD bars.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsReportOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4" />
                <span>{isSptEnabled ? 'Print Field Borelog (A4)' : 'Print Core Log (A4)'}</span>
              </button>
            </div>

            <FieldBorelogGraphicColumn
              borehole={currentBorehole}
              detailed={true}
              showSpt={isSptEnabled}
              selectedDepthM={selectedDepthM}
              onSelectDepth={setSelectedDepthM}
            />
          </div>
        )}

        {/* TAB 3: CORE BOX PHOTOS */}
        {activeTab === 'photos' && (
          <div className="space-y-4 max-w-6xl mx-auto text-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-100">
                  Core Box Photographic Catalog
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  Upload and organize core tray photographs with depth intervals, box numbering, and wet/dry core condition labels.
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenAddPhoto}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white shadow-sm transition-all cursor-pointer active:scale-95"
              >
                <Camera className="w-4 h-4" />
                <span>Add Core Box Photo</span>
              </button>
            </div>

            {(!currentBorehole.photos || currentBorehole.photos.length === 0) ? (
              <div className="bg-slate-900/90 backdrop-blur-md rounded-xl p-8 text-center border-2 border-dashed border-slate-700 text-slate-300">
                <Camera className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                <h3 className="text-sm font-black text-slate-100">No Core Box Photos Added Yet</h3>
                <p className="text-xs text-slate-400 font-medium max-w-md mx-auto mt-1 mb-4">
                  Add core tray photos labeled with depth ranges to include them in the final geotechnical PDF strip log report.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddPhoto}
                  className="px-4 py-2 rounded-lg text-xs font-black bg-orange-500 hover:bg-orange-600 text-white transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Upload First Box Photo</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {currentBorehole.photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="bg-slate-900/90 backdrop-blur-md rounded-xl border border-slate-800 overflow-hidden shadow-xl flex flex-col group text-slate-100"
                  >
                    {/* Header */}
                    <div className="p-3 border-b border-slate-800 flex items-center justify-between bg-slate-950">
                      <div>
                        <div className="font-bold text-xs text-slate-100">
                          Core Box #{photo.boxNumber}
                        </div>
                        <div className="text-[10px] font-mono font-bold text-orange-400">
                          {photo.depthFrom.toFixed(2)}m – {photo.depthTo.toFixed(2)}m
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-500/50">
                        {photo.condition}
                      </span>
                    </div>

                    {/* Image Preview */}
                    <div className="h-44 bg-slate-950 flex items-center justify-center relative overflow-hidden">
                      {photo.photoUrl ? (
                        <img
                          src={photo.photoUrl}
                          alt={`Box ${photo.boxNumber}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="text-center p-4 text-slate-500">
                          <Camera className="w-8 h-8 mx-auto mb-1 text-slate-600" />
                          <span className="text-[10px] font-bold">No photo uploaded</span>
                        </div>
                      )}
                    </div>

                    {/* Info & Actions */}
                    <div className="p-3 flex-1 flex flex-col justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-100 truncate">
                          {photo.photoTitle || 'Core Tray'}
                        </div>
                        {photo.notes && (
                          <div className="text-[11px] text-slate-400 font-medium mt-0.5 line-clamp-2">
                            {photo.notes}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-400 font-bold">
                        <span>Date: {photo.takenAt}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPhoto(photo);
                              setIsPhotoModalOpen(true);
                            }}
                            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-orange-400 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePhoto(photo.id)}
                            className="p-1 rounded hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BOREHOLE DETAILS & METADATA (FIELD BORELOG HEADER SETUP) */}
        {activeTab === 'metadata' && (
          <div className="max-w-5xl mx-auto space-y-5 text-slate-100">
            {/* Top Action Header */}
            <div className="bg-slate-900 rounded-xl p-5 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-slate-100">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-base font-black text-slate-100">
                    Field Borelog Header &amp; Geotechnical Setup
                  </h2>
                  <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/50">
                    Bore #{currentBorehole.boreholeId}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-medium">
                  Configure Name of Work, CH/Coordinates, G.L., Bore Type &amp; Dia, Groundwater Table/Level, and Commenced/Completed dates.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleSptMode(!isSptEnabled)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
                    isSptEnabled
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 hover:bg-amber-500/30'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${isSptEnabled ? 'bg-amber-400' : 'bg-slate-500'}`} />
                  <span>{isSptEnabled ? 'SPT Mode: Enabled ✓' : 'SPT Mode: Optional (Off)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadFieldBorelogSample()}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{isSptEnabled ? 'Load 65m SPT Sample' : 'Load 60–80m Sample'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenCreateBorehole}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-400" />
                  <span>Create Hole</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('runs')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{isSptEnabled ? 'Proceed to Field Borelog' : 'Proceed to Core Logging'}</span>
                  <span className="font-mono text-sm">&rarr;</span>
                </button>
              </div>
            </div>

            {/* Optional SPT & Soil Testing Mode Selector Card */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black text-slate-100 flex items-center gap-2">
                  <span>Include SPT &amp; Soil Sampling Workflow (Optional)</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      isSptEnabled
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {isSptEnabled ? 'ACTIVE IN WORKFLOW & REPORT' : 'HIDDEN (CORE LOG ONLY)'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isSptEnabled
                    ? 'Logs DS/UDS weights, 0-15 / 15-30 / 30-45 cm blows, N-value graph, and outputs the 17-column Field Borelog Report.'
                    : 'Only rock core runs (CRR% / RQD%), lithology profile, and Core Log Report are active. Enable above if SPT testing is performed.'}
                </p>
              </div>
              <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={isSptEnabled}
                  onChange={(e) => handleToggleSptMode(e.target.checked)}
                  className="accent-amber-400 w-4 h-4"
                />
                <span className="text-xs font-bold text-slate-200">Enable SPT &amp; N-Value Report</span>
              </label>
            </div>

            {/* Quick Hole Overview Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-slate-100">
              <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Terminated Depth</span>
                <span className="text-lg font-black font-mono tabular-nums text-slate-100">
                  {summary.totalDrilledDepth.toFixed(2)} m
                </span>
                <span className="text-[11px] font-medium text-slate-400 block mt-0.5">
                  {summary.strataCount} strata layers
                </span>
              </div>

              {isSptEnabled ? (
                <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">SPT &amp; Samples</span>
                  <span className="text-lg font-black font-mono tabular-nums text-amber-400">
                    {summary.sptCount} Tests
                  </span>
                  <span className="text-[11px] font-medium text-slate-400 block mt-0.5">
                    DS: {summary.dsCount} &bull; UDS: {summary.udsCount} &bull; Max N: {summary.maxNValue ?? '—'}
                  </span>
                </div>
              ) : (
                <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Dominant Rock</span>
                  <span className="text-base font-black text-amber-300 truncate block mt-0.5">
                    {summary.dominantLithology}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400 block mt-0.5">
                    Weathering: {summary.dominantWeathering}
                  </span>
                </div>
              )}

              <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Core Recovery (CRR)</span>
                <span className="text-lg font-black font-mono tabular-nums text-emerald-400">
                  {summary.averageTcr.toFixed(1)}%
                </span>
                <span className="text-[11px] font-medium text-slate-400 block mt-0.5">
                  {summary.runCount} core drilling runs
                </span>
              </div>

              <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">R.Q.D %</span>
                <span className="text-lg font-black font-mono tabular-nums text-sky-400">
                  {summary.averageRqd.toFixed(1)}%
                </span>
                <span className="text-[11px] font-medium text-slate-400 block mt-0.5">
                  {summary.overallRqdRating}
                </span>
              </div>
            </div>

            {/* Structured Field Borelog Header Form */}
            <div className="space-y-4 text-slate-100">
              {/* SECTION 1: Name of Work, Bore Number, Location, Sheet */}
              <div className="bg-slate-900 rounded-xl border border-slate-800 p-5 text-slate-100">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 mb-3 pb-2 border-b border-slate-800">
                  1. Field Borelog Identification &amp; Location
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-300 mb-1">Name of Work / Project</label>
                    <input
                      type="text"
                      value={currentBorehole.projectName}
                      onChange={(e) => updateBorehole({ ...currentBorehole, projectName: e.target.value })}
                      placeholder="e.g. Tunnel & River Crossing Geotechnical Investigation"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Bore Number</label>
                    <input
                      type="text"
                      value={currentBorehole.boreholeId}
                      onChange={(e) => updateBorehole({ ...currentBorehole, boreholeId: e.target.value })}
                      placeholder="e.g. 2 or BH-01"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Location / CH</label>
                    <input
                      type="text"
                      value={currentBorehole.chainageLabel || ''}
                      onChange={(e) => updateBorehole({ ...currentBorehole, chainageLabel: e.target.value })}
                      placeholder="e.g. CH : 269.7"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: G.L., Coordinates, Bore Type, Bore Dia, Water Table */}
              <div className="bg-slate-900 rounded-xl border border-slate-800 p-5 text-slate-100">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 mb-3 pb-2 border-b border-slate-800">
                  2. Ground Level, Bore Geometry &amp; Groundwater
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Location / G.L. (m RL)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={currentBorehole.collarElevation ?? 0}
                      onChange={(e) => {
                        const gl = parseFloat(e.target.value) || 0;
                        const gwt = currentBorehole.waterTableDepth;
                        updateBorehole({
                          ...currentBorehole,
                          collarElevation: gl,
                          waterTableElevation:
                            gwt !== undefined ? parseFloat((gl - gwt).toFixed(3)) : currentBorehole.waterTableElevation,
                        });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums font-bold focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Lat / Northing</label>
                    <input
                      type="text"
                      value={currentBorehole.coordinates?.northing || ''}
                      onChange={(e) =>
                        updateBorehole({
                          ...currentBorehole,
                          coordinates: { ...currentBorehole.coordinates, northing: e.target.value },
                        })
                      }
                      placeholder="e.g. N 13°3'12.0348''"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Long / Easting</label>
                    <input
                      type="text"
                      value={currentBorehole.coordinates?.easting || ''}
                      onChange={(e) =>
                        updateBorehole({
                          ...currentBorehole,
                          coordinates: { ...currentBorehole.coordinates, easting: e.target.value },
                        })
                      }
                      placeholder="e.g. E 79°50'28.5972''"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Bore Type / Method</label>
                    <select
                      value={currentBorehole.boreType || currentBorehole.drillingMethod}
                      onChange={(e) =>
                        updateBorehole({
                          ...currentBorehole,
                          boreType: e.target.value,
                          drillingMethod: e.target.value,
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold focus:border-amber-400 focus:outline-hidden"
                    >
                      {DRILLING_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Bore Dia (mm)</label>
                    <input
                      type="text"
                      value={currentBorehole.boreDiameterMm || currentBorehole.coreDiameter}
                      onChange={(e) =>
                        updateBorehole({
                          ...currentBorehole,
                          boreDiameterMm: e.target.value,
                          coreDiameter: e.target.value,
                        })
                      }
                      placeholder="e.g. 150 mm"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Ground Water Table (m)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={currentBorehole.waterTableDepth !== undefined ? currentBorehole.waterTableDepth : ''}
                      onChange={(e) => {
                        const gwt = e.target.value === '' ? undefined : parseFloat(e.target.value);
                        const gl = currentBorehole.collarElevation ?? 0;
                        updateBorehole({
                          ...currentBorehole,
                          waterTableDepth: gwt,
                          waterTableElevation: gwt !== undefined ? parseFloat((gl - gwt).toFixed(3)) : undefined,
                        });
                      }}
                      placeholder="e.g. 6.30"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums font-bold focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Ground Water Level (RL)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={currentBorehole.waterTableElevation !== undefined ? currentBorehole.waterTableElevation : ''}
                      onChange={(e) =>
                        updateBorehole({
                          ...currentBorehole,
                          waterTableElevation: e.target.value === '' ? undefined : parseFloat(e.target.value),
                        })
                      }
                      placeholder="e.g. 26.430"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono tabular-nums font-bold focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Termination Note</label>
                    <input
                      type="text"
                      value={currentBorehole.terminationNote || ''}
                      onChange={(e) => updateBorehole({ ...currentBorehole, terminationNote: e.target.value })}
                      placeholder={`Bore Hole terminated at ${summary.totalDrilledDepth.toFixed(2)}m`}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 3: Dates, Personnel & Entities */}
              <div className="bg-slate-900 rounded-xl border border-slate-800 p-5 text-slate-100">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 mb-3 pb-2 border-b border-slate-800">
                  3. Commenced / Completed Dates &amp; Entities
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Work Commenced On</label>
                    <input
                      type="date"
                      value={currentBorehole.startDate}
                      onChange={(e) => updateBorehole({ ...currentBorehole, startDate: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Work Completed On</label>
                    <input
                      type="date"
                      value={currentBorehole.completionDate}
                      onChange={(e) => updateBorehole({ ...currentBorehole, completionDate: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Logged By (Geologist)</label>
                    <input
                      type="text"
                      value={currentBorehole.loggedBy}
                      onChange={(e) => updateBorehole({ ...currentBorehole, loggedBy: e.target.value })}
                      placeholder="Geologist name"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Drilling Contractor</label>
                    <input
                      type="text"
                      value={currentBorehole.drillingContractor}
                      onChange={(e) => updateBorehole({ ...currentBorehole, drillingContractor: e.target.value })}
                      placeholder="Contractor entity"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">PMC / Consultant</label>
                    <input
                      type="text"
                      value={currentBorehole.pmcConsultant}
                      onChange={(e) => updateBorehole({ ...currentBorehole, pmcConsultant: e.target.value })}
                      placeholder="PMC consultant"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Client / Employer</label>
                    <input
                      type="text"
                      value={currentBorehole.clientEmployer}
                      onChange={(e) => updateBorehole({ ...currentBorehole, clientEmployer: e.target.value })}
                      placeholder="Client entity"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Actions Bar */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-100">
              <button
                type="button"
                onClick={() => handleDeleteBorehole(currentBorehole.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-400 hover:bg-rose-950/60 border border-rose-500/40 flex items-center gap-1.5 cursor-pointer order-2 sm:order-1 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Delete Borehole Log</span>
              </button>

              <div className="flex items-center gap-2 order-1 sm:order-2">
                <button
                  type="button"
                  onClick={() => setIsReportOpen(true)}
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isSptEnabled ? 'Preview Field Borelog (A4)' : 'Preview Core Log (A4)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('runs')}
                  className="px-5 py-2 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center gap-2 cursor-pointer transition-all"
                >
                  <span>{isSptEnabled ? 'Open Unified Field Borelog' : 'Open Core Logging'}</span>
                  <span className="font-mono text-sm">&rarr;</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: TRI-PARTY SIGN-OFF */}
        {activeTab === 'signoff' && (
          <div className="max-w-4xl mx-auto space-y-6 text-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-100 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-orange-500" />
                  <span>Tri-Party Geotechnical Sign-Off &amp; Approvals</span>
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  Role-stamped digital signatures for Contractor, PMC, and Client geologists with on-screen signature pad or PNG upload.
                </p>
              </div>

              {activeGeologistProfile && (
                <div className="text-xs text-emerald-400 bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-500/50 font-bold flex items-center gap-2">
                  <span>Logged in as: {activeGeologistProfile.name} ({activeGeologistProfile.role})</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-slate-100">
              {/* 1. CONTRACTOR CARD */}
              <div className="bg-slate-900/90 backdrop-blur-md rounded-xl border border-amber-500/40 p-4 flex flex-col justify-between shadow-sm text-slate-100">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-950/60 text-amber-300 border border-amber-600/60">
                      Contractor
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Drilling &amp; Logging</span>
                  </div>

                  <div className="space-y-2 text-xs text-slate-100">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Geologist Name</label>
                      <input
                        type="text"
                        value={currentBorehole.signOff.contractorName}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, contractorName: e.target.value },
                          })
                        }
                        placeholder="Contractor Geologist"
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Designation</label>
                      <input
                        type="text"
                        value={currentBorehole.signOff.contractorDesignation}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, contractorDesignation: e.target.value },
                          })
                        }
                        placeholder="Drilling Geologist"
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Date</label>
                      <input
                        type="date"
                        value={currentBorehole.signOff.contractorDate}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, contractorDate: e.target.value },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Signature</label>
                  <div className="eswa-signature-fit-box h-20 bg-white border border-slate-300 rounded-lg p-1.5 flex items-center justify-center overflow-hidden mb-2 relative">
                    {currentBorehole.signOff.contractorSignature ? (
                      <>
                        <img
                          src={currentBorehole.signOff.contractorSignature}
                          alt="Contractor Signature"
                          className="max-h-16 max-w-full w-auto h-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBorehole({
                              ...currentBorehole,
                              signOff: { ...currentBorehole.signOff, contractorSignature: '' },
                            })
                          }
                          title="Clear Contractor Signature"
                          className="absolute top-1 right-1.5 text-[10px] font-black text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          ✕
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-bold italic">No signature recorded</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveSigRole('contractor')}
                      className="flex-1 py-1.5 rounded text-[11px] font-black bg-amber-600 hover:bg-amber-500 text-slate-950 flex items-center justify-center gap-1 cursor-pointer shadow-xs transition-colors"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>Draw / Sign</span>
                    </button>

                    <label className="px-2.5 py-1.5 rounded text-[11px] font-black bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 flex items-center justify-center gap-1 cursor-pointer transition-colors">
                      <Upload className="w-3 h-3" />
                      <span>Upload PNG</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            updateBorehole({
                              ...currentBorehole,
                              signOff: {
                                ...currentBorehole.signOff,
                                contractorSignature: String(reader.result || ''),
                              },
                            });
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>

                    {activeGeologistProfile && activeGeologistProfile.role === 'Contractor' && (
                      <button
                        type="button"
                        onClick={() => applyActiveGeologistSignature('contractor')}
                        className="px-2.5 py-1.5 rounded text-[10px] font-black bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-xs transition-colors"
                        title="Auto-sign with active profile"
                      >
                        Use Profile
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. PMC CONSULTANT CARD */}
              <div className="bg-slate-900/90 backdrop-blur-md rounded-xl border border-blue-500/40 p-4 flex flex-col justify-between shadow-sm text-slate-100">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-950/60 text-blue-300 border border-blue-600/60">
                      PMC Consultant
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Review &amp; Witness</span>
                  </div>

                  <div className="space-y-2 text-xs text-slate-100">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">PMC Geologist</label>
                      <input
                        type="text"
                        value={currentBorehole.signOff.pmcName}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, pmcName: e.target.value },
                          })
                        }
                        placeholder="PMC Consultant Geologist"
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Designation</label>
                      <input
                        type="text"
                        value={currentBorehole.signOff.pmcDesignation}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, pmcDesignation: e.target.value },
                          })
                        }
                        placeholder="Geotechnical Specialist"
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Date</label>
                      <input
                        type="date"
                        value={currentBorehole.signOff.pmcDate}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, pmcDate: e.target.value },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Signature</label>
                  <div className="eswa-signature-fit-box h-20 bg-white border border-slate-300 rounded-lg p-1.5 flex items-center justify-center overflow-hidden mb-2 relative">
                    {currentBorehole.signOff.pmcSignature ? (
                      <>
                        <img
                          src={currentBorehole.signOff.pmcSignature}
                          alt="PMC Signature"
                          className="max-h-16 max-w-full w-auto h-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBorehole({
                              ...currentBorehole,
                              signOff: { ...currentBorehole.signOff, pmcSignature: '' },
                            })
                          }
                          title="Clear PMC Signature"
                          className="absolute top-1 right-1.5 text-[10px] font-black text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          ✕
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-bold italic">No signature recorded</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveSigRole('pmc')}
                      className="flex-1 py-1.5 rounded text-[11px] font-black bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center gap-1 cursor-pointer shadow-xs transition-colors"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>Draw / Sign</span>
                    </button>

                    <label className="px-2.5 py-1.5 rounded text-[11px] font-black bg-slate-800 hover:bg-slate-700 text-blue-300 border border-slate-700 flex items-center justify-center gap-1 cursor-pointer transition-colors">
                      <Upload className="w-3 h-3" />
                      <span>Upload PNG</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            updateBorehole({
                              ...currentBorehole,
                              signOff: {
                                ...currentBorehole.signOff,
                                pmcSignature: String(reader.result || ''),
                              },
                            });
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>

                    {activeGeologistProfile && activeGeologistProfile.role === 'PMC' && (
                      <button
                        type="button"
                        onClick={() => applyActiveGeologistSignature('pmc')}
                        className="px-2.5 py-1.5 rounded text-[10px] font-black bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-xs transition-colors"
                        title="Auto-sign with active profile"
                      >
                        Use Profile
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. CLIENT / EMPLOYER CARD */}
              <div className="bg-slate-900/90 backdrop-blur-md rounded-xl border border-emerald-500/40 p-4 flex flex-col justify-between shadow-sm text-slate-100">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-950/60 text-emerald-300 border border-emerald-600/60">
                      Client / Employer
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Approval &amp; Acceptance</span>
                  </div>

                  <div className="space-y-2 text-xs text-slate-100">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Representative</label>
                      <input
                        type="text"
                        value={currentBorehole.signOff.clientName}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, clientName: e.target.value },
                          })
                        }
                        placeholder="Client Geologist / Engineer"
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Designation</label>
                      <input
                        type="text"
                        value={currentBorehole.signOff.clientDesignation}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, clientDesignation: e.target.value },
                          })
                        }
                        placeholder="Executive Tunnel Engineer"
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-bold placeholder:text-slate-500 text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Date</label>
                      <input
                        type="date"
                        value={currentBorehole.signOff.clientDate}
                        onChange={(e) =>
                          updateBorehole({
                            ...currentBorehole,
                            signOff: { ...currentBorehole.signOff, clientDate: e.target.value },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Signature</label>
                  <div className="eswa-signature-fit-box h-20 bg-white border border-slate-300 rounded-lg p-1.5 flex items-center justify-center overflow-hidden mb-2 relative">
                    {currentBorehole.signOff.clientSignature ? (
                      <>
                        <img
                          src={currentBorehole.signOff.clientSignature}
                          alt="Client Signature"
                          className="max-h-16 max-w-full w-auto h-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBorehole({
                              ...currentBorehole,
                              signOff: { ...currentBorehole.signOff, clientSignature: '' },
                            })
                          }
                          title="Clear Client Signature"
                          className="absolute top-1 right-1.5 text-[10px] font-black text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          ✕
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-bold italic">No signature recorded</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveSigRole('client')}
                      className="flex-1 py-1.5 rounded text-[11px] font-black bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1 cursor-pointer shadow-xs transition-colors"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>Draw / Sign</span>
                    </button>

                    <label className="px-2.5 py-1.5 rounded text-[11px] font-black bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 flex items-center justify-center gap-1 cursor-pointer transition-colors">
                      <Upload className="w-3 h-3" />
                      <span>Upload PNG</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            updateBorehole({
                              ...currentBorehole,
                              signOff: {
                                ...currentBorehole.signOff,
                                clientSignature: String(reader.result || ''),
                              },
                            });
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>

                    {activeGeologistProfile && activeGeologistProfile.role === 'Client' && (
                      <button
                        type="button"
                        onClick={() => applyActiveGeologistSignature('client')}
                        className="px-2.5 py-1.5 rounded text-[10px] font-black bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-xs transition-colors"
                        title="Auto-sign with active profile"
                      >
                        Use Profile
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: DATA & STORAGE REGISTRY IN-PAGE */}
        {activeTab === 'storage' && (
          <div className="max-w-7xl mx-auto">
            <CoreDataAndStorageModal
              boreholes={boreholes}
              activeBoreholeId={currentBorehole.id}
              onSelectBorehole={handleSelectBorehole}
              onUpdateBoreholesList={(list) => {
                persistBoreholesForMode(list, list[0]?.id);
              }}
              onCreateNewHole={handleOpenCreateBorehole}
              onOpenReportForBorehole={(b) => {
                setTargetReportBorehole(b);
                setIsReportOpen(true);
              }}
              onClose={() => setActiveTab('metadata')}
              embedded={true}
            />
          </div>
        )}
      </main>

      {/* MODAL 1: ADD / EDIT CORE RUN MODAL */}
      {isRunModalOpen && editingRun && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="bg-slate-900 text-slate-100 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
              <h3 className="font-black text-sm text-slate-100 flex items-center gap-2">
                <span>Core Run #{editingRun.runNumber} Data Entry</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsRunModalOpen(false)}
                className="text-slate-400 hover:text-rose-400 text-2xl font-black cursor-pointer leading-none px-1"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-100">
              {/* Depth & Recovery Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Depth From (m)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingRun.depthFrom}
                    onChange={(e) => {
                      const from = parseFloat(e.target.value) || 0;
                      const metrics = calculateRunMetrics(from, editingRun.depthTo, editingRun.coreRecovered, editingRun.soundPiecesOver10cm);
                      setEditingRun({ ...editingRun, depthFrom: from, ...metrics });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Depth To (m)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingRun.depthTo}
                    onChange={(e) => {
                      const to = parseFloat(e.target.value) || 0;
                      const metrics = calculateRunMetrics(editingRun.depthFrom, to, editingRun.coreRecovered, editingRun.soundPiecesOver10cm);
                      setEditingRun({ ...editingRun, depthTo: to, ...metrics });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Core Recovered (m)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingRun.coreRecovered}
                    onChange={(e) => {
                      const rec = parseFloat(e.target.value) || 0;
                      const metrics = calculateRunMetrics(editingRun.depthFrom, editingRun.depthTo, rec, editingRun.soundPiecesOver10cm);
                      setEditingRun({ ...editingRun, coreRecovered: rec, ...metrics });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Pieces ≥10cm (m)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingRun.soundPiecesOver10cm}
                    onChange={(e) => {
                      const sound = parseFloat(e.target.value) || 0;
                      const metrics = calculateRunMetrics(editingRun.depthFrom, editingRun.depthTo, editingRun.coreRecovered, sound);
                      setEditingRun({ ...editingRun, soundPiecesOver10cm: sound, ...metrics });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Instant Calculated Metrics Preview */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-orange-950/40 border border-orange-500/40">
                  <span className="text-[10px] font-bold text-orange-400 block uppercase">
                    Run Length
                  </span>
                  <span className="font-mono font-black text-sm text-slate-100">
                    {editingRun.runLength.toFixed(2)} m
                  </span>
                </div>

                <div className="p-2 rounded-lg bg-orange-950/40 border border-orange-500/40">
                  <span className="text-[10px] font-bold text-orange-400 block uppercase">
                    TCR (Total Recovery)
                  </span>
                  <span className="font-mono font-black text-sm text-slate-100">
                    {editingRun.tcrPercent.toFixed(1)}%
                  </span>
                </div>

                <div className="p-2 rounded-lg bg-orange-950/40 border border-orange-500/40">
                  <span className="text-[10px] font-bold text-orange-400 block uppercase">
                    RQD &amp; Rating
                  </span>
                  <span className="font-mono font-black text-sm text-slate-100">
                    {editingRun.rqdPercent.toFixed(1)}% ({editingRun.rqdRating})
                  </span>
                </div>
              </div>

              {/* Lithology & Geotechnical Classifications */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Lithology / Rock Type
                  </label>
                  <select
                    value={editingRun.lithology}
                    onChange={(e) => {
                      const selected = COMMON_LITHOLOGIES.find((l) => l.name === e.target.value);
                      setEditingRun({
                        ...editingRun,
                        lithology: e.target.value,
                        lithologyColor: selected?.color || '#FB7185',
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold focus:border-orange-500 focus:outline-hidden"
                  >
                    {COMMON_LITHOLOGIES.map((l) => (
                      <option key={l.name} value={l.name}>
                        {l.name} ({l.group})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Weathering Grade
                  </label>
                  <select
                    value={editingRun.weathering}
                    onChange={(e) =>
                      setEditingRun({
                        ...editingRun,
                        weathering: e.target.value as any,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold focus:border-orange-500 focus:outline-hidden"
                  >
                    {WEATHERING_GRADES.map((w) => (
                      <option key={w.code} value={w.code}>
                        {w.code} - {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    ISRM Strength Grade
                  </label>
                  <select
                    value={editingRun.strengthGrade}
                    onChange={(e) =>
                      setEditingRun({
                        ...editingRun,
                        strengthGrade: e.target.value as any,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold focus:border-orange-500 focus:outline-hidden"
                  >
                    {STRENGTH_GRADES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code} ({s.ucsRange})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Core Box & Fractures */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Core Box Number
                  </label>
                  <input
                    type="text"
                    value={editingRun.coreBoxNumber}
                    onChange={(e) => setEditingRun({ ...editingRun, coreBoxNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Fracture Frequency (FF/m)
                  </label>
                  <input
                    type="number"
                    value={editingRun.fractureFrequency || 0}
                    onChange={(e) =>
                      setEditingRun({ ...editingRun, fractureFrequency: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Descriptions & Remarks */}
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                  Discontinuity Description &amp; Joint Sets
                </label>
                <input
                  type="text"
                  value={editingRun.discontinuitiesDescription || ''}
                  onChange={(e) => setEditingRun({ ...editingRun, discontinuitiesDescription: e.target.value })}
                  placeholder="e.g. J1 dip 65°, rough planar, tight contact; calcite infill <1mm"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-medium placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                  Geological Remarks &amp; Ingress Observations
                </label>
                <input
                  type="text"
                  value={editingRun.remarks || ''}
                  onChange={(e) => setEditingRun({ ...editingRun, remarks: e.target.value })}
                  placeholder="e.g. Intact solid cylindrical core; no water ingress observed"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-medium placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsRunModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveRun(editingRun)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white shadow-sm cursor-pointer"
              >
                Save Run Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD / EDIT CORE BOX PHOTO MODAL */}
      {isPhotoModalOpen && editingPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="bg-slate-900 text-slate-100 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-lg overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
              <h3 className="font-black text-sm text-slate-100">
                Core Box #{editingPhoto.boxNumber} Photo Entry
              </h3>
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="text-slate-400 hover:text-rose-400 text-2xl font-black cursor-pointer leading-none px-1"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-100">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Box Number
                  </label>
                  <input
                    type="text"
                    value={editingPhoto.boxNumber}
                    onChange={(e) => setEditingPhoto({ ...editingPhoto, boxNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    From (m)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPhoto.depthFrom}
                    onChange={(e) =>
                      setEditingPhoto({ ...editingPhoto, depthFrom: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    To (m)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPhoto.depthTo}
                    onChange={(e) =>
                      setEditingPhoto({ ...editingPhoto, depthTo: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                  Core Condition
                </label>
                <div className="flex items-center gap-4">
                  {(['Wet', 'Dry', 'Natural'] as const).map((cond) => (
                    <label key={cond} className="flex items-center gap-1.5 cursor-pointer font-bold text-slate-200">
                      <input
                        type="radio"
                        checked={editingPhoto.condition === cond}
                        onChange={() => setEditingPhoto({ ...editingPhoto, condition: cond })}
                        className="text-orange-500 focus:ring-orange-500"
                      />
                      <span>{cond}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Photo Upload / Camera Picker */}
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                  Core Box Photo Image
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (evt) => {
                        const dataUrl = evt.target?.result as string;
                        setEditingPhoto({ ...editingPhoto, photoUrl: dataUrl });
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="w-full text-xs text-slate-300 font-medium file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-700 file:text-xs file:font-bold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 cursor-pointer"
                />

                {editingPhoto.photoUrl && (
                  <div className="mt-2 h-36 bg-slate-950 rounded-lg overflow-hidden border border-slate-800">
                    <img
                      src={editingPhoto.photoUrl}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                  Notes / Observations
                </label>
                <input
                  type="text"
                  value={editingPhoto.notes || ''}
                  onChange={(e) => setEditingPhoto({ ...editingPhoto, notes: e.target.value })}
                  placeholder="e.g. Natural daylight photo showing clean core joints"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-medium placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSavePhoto(editingPhoto)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white cursor-pointer"
              >
                Save Photo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: DRAW SIGNATURE PAD MODAL */}
      {activeSigRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="bg-slate-900 text-slate-100 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
              <h3 className="font-black text-sm text-slate-100 uppercase flex items-center gap-1.5">
                <PenTool className="w-4 h-4 text-orange-500" />
                <span>Draw {activeSigRole} Geologist Signature</span>
              </h3>
              <button
                type="button"
                onClick={() => setActiveSigRole(null)}
                className="text-slate-400 hover:text-rose-400 text-2xl font-black cursor-pointer leading-none px-1"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div className="p-5 space-y-3 text-slate-100">
              <p className="text-xs text-slate-400 font-medium">
                Use your finger or mouse to draw your signature below or upload a PNG file.
              </p>

              <div className="border-2 border-slate-400 rounded-xl overflow-hidden bg-white">
                <canvas
                  ref={sigCanvasRef}
                  width={380}
                  height={150}
                  onMouseDown={startDrawingSig}
                  onMouseMove={drawSig}
                  onMouseUp={stopDrawingSig}
                  onMouseLeave={stopDrawingSig}
                  onTouchStart={startDrawingSig}
                  onTouchMove={drawSig}
                  onTouchEnd={stopDrawingSig}
                  className="w-full h-36 touch-none cursor-crosshair block bg-white"
                />
              </div>

              {/* Upload PNG Alternative */}
              <div className="pt-2 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={clearSigCanvas}
                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 cursor-pointer transition-colors"
                >
                  Clear Pad
                </button>

                <label className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 cursor-pointer inline-flex items-center gap-1 transition-colors">
                  <Upload className="w-3.5 h-3.5 text-orange-500" />
                  <span>Upload PNG</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (evt) => {
                          const dataUrl = evt.target?.result as string;
                          const signOff = { ...currentBorehole.signOff };
                          const today = new Date().toISOString().split('T')[0];
                          if (activeSigRole === 'contractor') {
                            signOff.contractorSignature = dataUrl;
                            signOff.contractorDate = today;
                          } else if (activeSigRole === 'pmc') {
                            signOff.pmcSignature = dataUrl;
                            signOff.pmcDate = today;
                          } else {
                            signOff.clientSignature = dataUrl;
                            signOff.clientDate = today;
                          }
                          updateBorehole({ ...currentBorehole, signOff });
                          setActiveSigRole(null);
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveSigRole(null)}
                className="px-3.5 py-1.5 rounded text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveSigCanvasToRole(activeSigRole)}
                className="px-4 py-1.5 rounded text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white cursor-pointer"
              >
                Save Signature
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: CREATE NEW BOREHOLE MODAL */}
      {isCreateBoreholeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-slate-900 text-slate-100 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-xl overflow-hidden my-auto">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-orange-600 text-white shadow-xs">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-100">Create New Borehole Log</h3>
                  <p className="text-xs text-slate-400 font-medium">
                    Set up engineering parameters for a new continuous core logging sheet.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCreateBoreholeModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleCreateNewBoreholeSubmit} className="p-5 space-y-4 text-xs text-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Borehole ID <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={newBoreholeForm.boreholeId}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, boreholeId: e.target.value })}
                    placeholder="e.g. BH-02, PBH-104"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold text-sm placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                    autoFocus
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Project Name
                  </label>
                  <input
                    type="text"
                    value={newBoreholeForm.projectName}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, projectName: e.target.value })}
                    placeholder="Project Name"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-medium placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Location / Chainage
                  </label>
                  <input
                    type="text"
                    value={newBoreholeForm.chainageLabel}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, chainageLabel: e.target.value })}
                    placeholder="e.g. Ch. 120+450"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Tunnel Alignment / Drive
                  </label>
                  <input
                    type="text"
                    value={newBoreholeForm.tunnelName}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, tunnelName: e.target.value })}
                    placeholder="e.g. Main Tunnel Drive"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-medium placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Collar RL (m a.s.l.)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={newBoreholeForm.collarElevation}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, collarElevation: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Inclination (°)
                  </label>
                  <input
                    type="number"
                    value={newBoreholeForm.inclinationDeg}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, inclinationDeg: parseInt(e.target.value, 10) || -90 })}
                    placeholder="-90 for vertical"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Azimuth (°)
                  </label>
                  <input
                    type="number"
                    value={newBoreholeForm.azimuthDeg}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, azimuthDeg: parseInt(e.target.value, 10) || 0 })}
                    placeholder="0 - 360"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono font-bold placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Core Diameter
                  </label>
                  <select
                    value={newBoreholeForm.coreDiameter}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, coreDiameter: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold focus:border-orange-500 focus:outline-hidden"
                  >
                    {CORE_DIAMETERS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Drilling Method
                  </label>
                  <select
                    value={newBoreholeForm.drillingMethod}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, drillingMethod: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-bold focus:border-orange-500 focus:outline-hidden"
                  >
                    {DRILLING_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Drilling Contractor
                  </label>
                  <input
                    type="text"
                    value={newBoreholeForm.drillingContractor}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, drillingContractor: e.target.value })}
                    placeholder="Contractor entity"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-medium placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                    Logged By (Geologist)
                  </label>
                  <input
                    type="text"
                    value={newBoreholeForm.loggedBy}
                    onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, loggedBy: e.target.value })}
                    placeholder="Geologist name"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-medium placeholder:text-slate-500 focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newBoreholeForm.includeSpt}
                  onChange={(e) => setNewBoreholeForm({ ...newBoreholeForm, includeSpt: e.target.checked })}
                  className="mt-0.5 accent-amber-400 w-4 h-4 shrink-0"
                />
                <div>
                  <div className="text-xs font-bold text-slate-100">
                    Include SPT &amp; Soil Sampling Workflow (Optional)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Enable for Standard Penetration Testing (DS/UDS blows &amp; N-Value chart). Leave unchecked for standard Rock Core Logging (CRR/RQD).
                  </div>
                </div>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateBoreholeModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white shadow-sm cursor-pointer"
                >
                  Create &amp; View Hole Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: FULL PRINTABLE FIELD BORELOG REPORT */}
      {isReportOpen && (
        <CoreLogReportModal
          borehole={targetReportBorehole || currentBorehole}
          onUpdateBorehole={(updated) => {
            updateBorehole(updated);
            if (targetReportBorehole && targetReportBorehole.id === updated.id) {
              setTargetReportBorehole(updated);
            }
          }}
          onClose={() => {
            setIsReportOpen(false);
            setTargetReportBorehole(null);
          }}
        />
      )}

      {/* MODAL 6: DATA & STORAGE REGISTRY MODAL */}
      {isStorageCenterOpen && (
        <CoreDataAndStorageModal
          boreholes={boreholes}
          activeBoreholeId={currentBorehole.id}
          onSelectBorehole={handleSelectBorehole}
          onUpdateBoreholesList={(list) => {
            persistBoreholesForMode(list, list[0]?.id);
          }}
          onCreateNewHole={handleOpenCreateBorehole}
          onOpenReportForBorehole={(b) => {
            setTargetReportBorehole(b);
            setIsReportOpen(true);
          }}
          onClose={() => setIsStorageCenterOpen(false)}
        />
      )}
    </div>
  );
});
CoreLoggingWorkspace.displayName = 'CoreLoggingWorkspace';
