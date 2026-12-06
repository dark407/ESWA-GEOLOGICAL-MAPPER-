// ============================================================================
// I-System: Index of Ground-Structure (2021 Edition)
// Reference: H. Bineshian (2021), Journal of Engineering Geology, Vol XLVI, No 1
// Complete independent calculation & characterisation engine:
//   - Eq 1–8 & Tables 2–8: Ai, Ci, Hi, Pi, Si, DFi, ETi
//   - Eq 9–10: SF & MSF PGA scaling helpers
//   - Tables 9–12: (I)-Class for Underground (UndS) & Surface/Semi-surface (SurS)
//     including Special Classes (I)-BP, (I)-TD, (I)-VP
//   - Section 10: Complete decoded nomenclature + D/B/H/(I)-scaled measure lengths
//   - Eq 11–16 & Fig 13: (I)-GC Ground Characterisation (Eg, νg, σcg, σtg, Cg, φg)
//   - Appendix 1: GCD Water Injection Test (Eq 17–18, Table 13)
//   - Appendix 2: ViD Assessment via USBM PPV, Di, GCef, HCF (Eq 19–22, Tables 14–17)
//   - Appendix 3: Pull Length Advisor (Eq 23–24, PL & DL)
//   - Appendix 4: SSH Convergence & SRH / CYSS Guidelines (Tables 18–20)
//   - Appendix 6: Systematic Bolting Calculator (Eq 25–26, Table 21)
//   - Appendix 7: Worked Verification Case USBRL-T05
// ============================================================================

export type ISystemStructureType = 'UndS' | 'SurS';
export type ISystemStressRegime = 'SIGMA_V_GE_SIGMA_H' | 'SIGMA_V_LT_SIGMA_H';

export interface ISystemSelectOption {
  id: string;
  label: string;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  value: number;
  notes?: string;
  isSoilNa?: boolean;
  specialFlag?: 'BP' | 'TD' | 'VP';
}

// ============================================================================
// TABLE 2: ARMATURE INDEX (Ai) OPTIONS
// ============================================================================

export const ISYSTEM_ADN_OPTIONS: ISystemSelectOption[] = [
  { id: 'adn_0_9', label: '0 - 9', value: 10.0, notes: '0–9 discontinuities per meter' },
  { id: 'adn_10_14', label: '10 - 14', value: 7.5, notes: '10–14 discontinuities per meter' },
  { id: 'adn_15_19', label: '15 - 19', value: 5.0, notes: '15–19 discontinuities per meter' },
  { id: 'adn_20_24', label: '20 - 24', value: 2.5, notes: '20–24 discontinuities per meter' },
  { id: 'adn_ge_25', label: '≥ 25', value: 0.0, notes: '≥ 25 discontinuities per meter' },
  { id: 'adn_na_granular', label: 'n/a or Granular', value: 0.0, isSoilNa: true, notes: 'Select for soil mass (not discontinuum)' },
];

export const ISYSTEM_ADS_OPTIONS: ISystemSelectOption[] = [
  { id: 'ads_0', label: '0', value: 10.0, notes: 'Jointless / zero discontinuity sets' },
  { id: 'ads_1', label: '1', value: 9.0, notes: '1 discontinuity set' },
  { id: 'ads_2', label: '2', value: 7.0, notes: '2 discontinuity sets' },
  { id: 'ads_3', label: '3', value: 4.0, notes: '3 discontinuity sets' },
  { id: 'ads_ge_4', label: '≥ 4', value: 0.0, notes: '4 or more discontinuity sets' },
  { id: 'ads_na_granular', label: 'n/a or Granular', value: 0.0, isSoilNa: true, notes: 'Select for soil mass (not discontinuum)' },
];

export const ISYSTEM_ADI_OPTIONS: ISystemSelectOption[] = [
  { id: 'adi_na_granular', label: 'n/a or Granular', value: 0.0, isSoilNa: true, notes: 'Applies for soil mass or continuum rule (adn < 2.50 or ads < 4.00)' },
  { id: 'adi_0_10', label: '0 - 10°', value: -1.0, notes: 'Dip angle of most unfavourable set: 0–10°' },
  { id: 'adi_11_30', label: '11 - 30°', value: -1.5, notes: 'Dip angle of most unfavourable set: 11–30°' },
  { id: 'adi_31_60', label: '31 - 60°', value: -2.0, notes: 'Dip angle of most unfavourable set: 31–60°' },
  { id: 'adi_61_90', label: '61 - 90°', value: -2.5, notes: 'Dip angle of most unfavourable set: 61–90°' },
];

export const ISYSTEM_ADA_OPTIONS: ISystemSelectOption[] = [
  { id: 'ada_na_granular', label: 'n/a or Granular', value: 1.0, isSoilNa: true },
  { id: 'ada_tight', label: 'Tight', value: 1.0 },
  { id: 'ada_semi_tight', label: 'Semi-Tight', value: 0.95 },
  { id: 'ada_open', label: 'Open', value: 0.9 },
];

export const ISYSTEM_ADD_OPTIONS: ISystemSelectOption[] = [
  { id: 'add_na_granular', label: 'n/a or Granular', value: 1.0, isSoilNa: true },
  { id: 'add_unweathered', label: 'Unweathered/Unaltered', value: 1.0 },
  { id: 'add_semi_integrated', label: 'Semi-Integrated', value: 0.95 },
  { id: 'add_weathered', label: 'Weathered/Altered', value: 0.9 },
];

export const ISYSTEM_ADF_OPTIONS: ISystemSelectOption[] = [
  { id: 'adf_na_granular', label: 'n/a or Granular', value: 1.0, isSoilNa: true },
  { id: 'adf_high', label: 'High Friction - Rough/Uneven', value: 1.0 },
  { id: 'adf_moderate', label: 'Moderate Friction - Nonsmooth', value: 0.95 },
  { id: 'adf_low', label: 'Low Friction - Smooth/Even', value: 0.9 },
];

export const ISYSTEM_ADP_OPTIONS: ISystemSelectOption[] = [
  { id: 'adp_na_granular', label: 'n/a or Granular', value: 1.0, isSoilNa: true },
  { id: 'adp_lt_09d', label: '< 0.90 × D (or B for SurS)', value: 1.0 },
  { id: 'adp_ge_09d', label: '≥ 0.90 × D (or B for SurS)', value: 0.9 },
];

// ============================================================================
// TABLE 3: CONFIGURATION INDEX (Ci) OPTIONS
// ============================================================================

export const ISYSTEM_CPC_OPTIONS: ISystemSelectOption[] = [
  { id: 'cpc_homogeneous', label: 'Homogeneous or Isotropic or Jointless or Granular', value: 1.0, notes: 'Select when medium is intact jointless rock or granular soil mass' },
  { id: 'cpc_fractured_slightly', label: 'Fractured - Slightly', value: 0.95 },
  { id: 'cpc_faulted_brittle_single', label: 'Faulted - Brittle Single', value: 0.9 },
  { id: 'cpc_folded_anticline', label: 'Folded - Anticline/Syncline', value: 0.85 },
  { id: 'cpc_folded_dome', label: 'Folded - Dome/Basin', value: 0.8 },
  { id: 'cpc_fractured_moderately', label: 'Fractured - Moderately', value: 0.75 },
  { id: 'cpc_faulted_graben', label: 'Faulted - Graben/Horst', value: 0.7 },
  { id: 'cpc_folded_complex', label: 'Folded - Complex/Plunging', value: 0.65 },
  { id: 'cpc_fractured_highly', label: 'Fractured - Highly', value: 0.6 },
  { id: 'cpc_faulted_multiple', label: 'Faulted - Brittle/Ductile Multiple', value: 0.55 },
  { id: 'cpc_unconformities', label: 'Differed - Unconformities', value: 0.5 },
  { id: 'cpc_bp', label: 'BP - High Stress Zone; High Overburden - e.g., Rock Burst, Coal Burst', value: 0.45, specialFlag: 'BP' },
  { id: 'cpc_tectonised', label: 'Tectonised - Complex of Geostructures', value: 0.4 },
  { id: 'cpc_sheared', label: 'Sheared - High Shear Stresses - e.g., Mylonite', value: 0.35 },
  { id: 'cpc_td', label: 'TD - Flaky/Micaceous/Cleated - Coals, Mudstone, Phyllite, Schist, Shale, Slate, Young Sandstones', value: 0.3, specialFlag: 'TD' },
  { id: 'cpc_vp', label: 'VP - Incremental-Sudden Large Shear Movement, Cyclic Mobility-Flow Liquefaction, Limited-Continuous Debris Discharge - Flowing/Overrunning', value: 0.25, specialFlag: 'VP' },
];

export const ISYSTEM_CSC_OPTIONS: ISystemSelectOption[] = [
  { id: 'csc_continuum_massive', label: 'Continuum Massive Rock', value: 20.0, notes: 'Unlayered, structurally interlocked rock mass or intact rock' },
  { id: 'csc_layered_gt_100', label: 'Layered Rock (> 100 cm)', value: 17.0 },
  { id: 'csc_layered_100_10', label: 'Layered Rock (100 - 10 cm)', value: 15.0 },
  { id: 'csc_clastic', label: 'Clastic Breccia/Conglomerate', value: 13.0 },
  { id: 'csc_layered_lt_10', label: 'Layered Rock (< 10 cm)', value: 11.0 },
  { id: 'csc_foliated', label: 'Foliated/Laminar/Platy Rock', value: 9.0 },
  { id: 'csc_coarse_soil', label: 'Coarse Grained Skeleton Soil', value: 7.0 },
  { id: 'csc_cohesive_soil', label: 'Cohesive Matrix Skeleton Soil', value: 4.0 },
  { id: 'csc_single_dense_soil', label: 'Single Grained Skeleton Soil - Dense Texture', value: 2.0 },
  { id: 'csc_single_loose_soil', label: 'Single Grained Skeleton Soil - Loose Texture', value: 0.0 },
];

// ============================================================================
// TABLE 4: HYDRO INDEX (Hi) OPTIONS
// ============================================================================

export const ISYSTEM_HGC_OPTIONS: ISystemSelectOption[] = [
  { id: 'hgc_dry', label: '(≤ 0.99) or [Dry]', secondaryLabel: 'GCD ≤ 0.99 (Very Low - VL)', tertiaryLabel: 'Dry', value: 20.0 },
  { id: 'hgc_humid', label: '(1 - 1.99) or [Humid]', secondaryLabel: 'GCD 1–1.99 (Low - L)', tertiaryLabel: 'Humid', value: 19.0 },
  { id: 'hgc_damp', label: '(2 - 2.99) or [Damp]', secondaryLabel: 'GCD 2–2.99 (Low - L)', tertiaryLabel: 'Damp', value: 18.0 },
  { id: 'hgc_moist', label: '(3 - 4.99) or [Moist]', secondaryLabel: 'GCD 3–4.99 (Low - L)', tertiaryLabel: 'Moist', value: 16.0 },
  { id: 'hgc_leak', label: '(5 - 6.99) or [Leak]', secondaryLabel: 'GCD 5–6.99 (Moderate - M⁻)', tertiaryLabel: 'Leak', value: 15.0 },
  { id: 'hgc_wet', label: '(7 - 9.99) or [Wet]', secondaryLabel: 'GCD 7–9.99 (Moderate - M⁻)', tertiaryLabel: 'Wet', value: 13.0 },
  { id: 'hgc_drip', label: '(10 - 14) or [Drip]', secondaryLabel: 'GCD 10–14 (Moderate - M⁻)', tertiaryLabel: 'Drip', value: 11.0 },
  { id: 'hgc_shower', label: '(15 - 24) or [Shower]', secondaryLabel: 'GCD 15–24 (Medium - M⁺)', tertiaryLabel: 'Shower', value: 9.0 },
  { id: 'hgc_flow', label: '(25 - 49) or [Flow]', secondaryLabel: 'GCD 25–49 (Medium - M⁺)', tertiaryLabel: 'Flow', value: 6.0 },
  { id: 'hgc_gush', label: '(50 - 99) or [Gush]', secondaryLabel: 'GCD 50–99 (High - H)', tertiaryLabel: 'Gush', value: 3.0 },
  { id: 'hgc_burst', label: '(≥ 100) or [Burst]', secondaryLabel: 'GCD ≥ 100 (Very High - VH)', tertiaryLabel: 'Burst', value: 0.0 },
];

export const ISYSTEM_HGS_OPTIONS: ISystemSelectOption[] = [
  { id: 'hgs_ge7', label: '≥ 7 Mohs', value: 1.0 },
  { id: 'hgs_6', label: '6 Mohs', value: 0.6 },
  { id: 'hgs_5', label: '5 Mohs', value: 0.5 },
  { id: 'hgs_4', label: '4 Mohs', value: 0.4 },
  { id: 'hgs_3', label: '3 Mohs', value: 0.3 },
  { id: 'hgs_2', label: '2 Mohs', value: 0.2 },
  { id: 'hgs_1', label: '1 Mohs', value: 0.1 },
  { id: 'hgs_moulded_light', label: 'Moulded by Light Finger Pressure', value: 0.05 },
  { id: 'hgs_exuded', label: 'Exuded between Fingers', value: 0.0 },
];

// ============================================================================
// TABLE 5: PROPERTIES INDEX (Pi) OPTIONS
// ============================================================================

export const ISYSTEM_PCC_OPTIONS: ISystemSelectOption[] = [
  { id: 'pcc_indurated', label: 'Indurated', value: 8.0 },
  { id: 'pcc_large_particles', label: 'Large Size Particles', value: 6.5 },
  { id: 'pcc_picked_difficult', label: 'Picked Difficult', value: 5.0 },
  { id: 'pcc_picked_easily', label: 'Picked Easily', value: 3.5 },
  { id: 'pcc_shovelled_difficult', label: 'Shovelled Difficult', value: 2.0 },
  { id: 'pcc_shovelled_easily', label: 'Shovelled Easily', value: 0.5 },
  { id: 'pcc_foot_imprint', label: 'Foot Imprint Easily', value: 0.0 },
];

export const ISYSTEM_PDC_OPTIONS: ISystemSelectOption[] = [
  { id: 'pdc_never_thumbnail', label: 'Never Indented by Thumbnail', value: 6.0 },
  { id: 'pdc_hardly_thumbnail', label: 'Indented Hardly by Thumbnail', value: 5.0 },
  { id: 'pdc_thumbnail', label: 'Indented by Thumbnail', value: 4.0 },
  { id: 'pdc_thumb', label: 'Indented by Thumb', value: 3.0 },
  { id: 'pdc_strong_finger', label: 'Moulded by Strong Finger Pressure', value: 2.0 },
  { id: 'pdc_light_finger', label: 'Moulded by Light Finger Pressure', value: 1.0 },
  { id: 'pdc_exuded', label: 'Exuded between Fingers when Squeezed in Hand', value: 0.0 },
];

export const ISYSTEM_PPS_OPTIONS: ISystemSelectOption[] = [
  { id: 'pps_na_rock', label: 'n/a e.g., Rock', value: 3.0 },
  { id: 'pps_boulder', label: 'Boulder', value: 3.0 },
  { id: 'pps_cobble', label: 'Cobble', value: 2.5 },
  { id: 'pps_pebble', label: 'Pebble', value: 2.0 },
  { id: 'pps_gravel', label: 'Gravel', value: 1.5 },
  { id: 'pps_sand', label: 'Sand', value: 1.0 },
  { id: 'pps_silt', label: 'Silt', value: 0.5 },
  { id: 'pps_clay', label: 'Clay', value: 0.0 },
];

export const ISYSTEM_PPM_OPTIONS: ISystemSelectOption[] = [
  { id: 'ppm_na_rock', label: 'n/a e.g., Rock', value: 2.0 },
  { id: 'ppm_angular', label: 'Angular', value: 2.0 },
  { id: 'ppm_subangular', label: 'Sub-angular', value: 1.5 },
  { id: 'ppm_flat', label: 'Flat', value: 0.75 },
  { id: 'ppm_rounded', label: 'Rounded', value: 0.0 },
];

export const ISYSTEM_PBW_OPTIONS: ISystemSelectOption[] = [
  { id: 'pbw_ge6000', label: '(≥ 6000) or [≥ 3300]', secondaryLabel: 'Vp ≥ 6000 m/s', tertiaryLabel: 'Vs ≥ 3300 m/s', value: 1.0 },
  { id: 'pbw_5000', label: '(5999 - 5000) or [3299 - 2900]', secondaryLabel: 'Vp 5999–5000 m/s', tertiaryLabel: 'Vs 3299–2900 m/s', value: 0.9 },
  { id: 'pbw_4500', label: '(4999 - 4500) or [2899 - 2600]', secondaryLabel: 'Vp 4999–4500 m/s', tertiaryLabel: 'Vs 2899–2600 m/s', value: 0.8 },
  { id: 'pbw_4000', label: '(4499 - 4000) or [2599 - 2200]', secondaryLabel: 'Vp 4499–4000 m/s', tertiaryLabel: 'Vs 2599–2200 m/s', value: 0.7 },
  { id: 'pbw_3500', label: '(3999 - 3500) or [2199 - 2000]', secondaryLabel: 'Vp 3999–3500 m/s', tertiaryLabel: 'Vs 2199–2000 m/s', value: 0.65 },
  { id: 'pbw_3000', label: '(3499 - 3000) or [1999 - 1500]', secondaryLabel: 'Vp 3499–3000 m/s', tertiaryLabel: 'Vs 1999–1500 m/s', value: 0.6 },
  { id: 'pbw_2500', label: '(2999 - 2500) or [1499 - 1000]', secondaryLabel: 'Vp 2999–2500 m/s', tertiaryLabel: 'Vs 1499–1000 m/s', value: 0.55 },
  { id: 'pbw_2000', label: '(2499 - 2000) or [999 - 750]', secondaryLabel: 'Vp 2499–2000 m/s', tertiaryLabel: 'Vs 999–750 m/s', value: 0.5 },
  { id: 'pbw_1000', label: '(1999 - 1000) or [749 - 300]', secondaryLabel: 'Vp 1999–1000 m/s', tertiaryLabel: 'Vs 749–300 m/s', value: 0.45 },
  { id: 'pbw_le999', label: '(≤ 999) or [≤ 299]', secondaryLabel: 'Vp ≤ 999 m/s', tertiaryLabel: 'Vs ≤ 299 m/s', value: 0.4 },
];

// ============================================================================
// TABLE 6: STRENGTH INDEX (Si) OPTIONS
// ============================================================================

export interface ISystemUcsOption extends ISystemSelectOption {
  representativeUcsMpa: number;
}

export const ISYSTEM_SCS_OPTIONS: ISystemUcsOption[] = [
  { id: 'scs_ge200', label: '≥ 200 MPa', value: 20.0, representativeUcsMpa: 210 },
  { id: 'scs_199_150', label: '199 - 150 MPa', value: 19.0, representativeUcsMpa: 175 },
  { id: 'scs_149_100', label: '149 - 100 MPa', value: 18.0, representativeUcsMpa: 125 },
  { id: 'scs_99_75', label: '99 - 75 MPa', value: 16.0, representativeUcsMpa: 85 },
  { id: 'scs_74_50', label: '74 - 50 MPa', value: 14.0, representativeUcsMpa: 60 },
  { id: 'scs_49_30', label: '49 - 30 MPa', value: 12.0, representativeUcsMpa: 40 },
  { id: 'scs_29_20', label: '29 - 20 MPa', value: 10.0, representativeUcsMpa: 25 },
  { id: 'scs_19_10', label: '19 - 10 MPa', value: 9.0, representativeUcsMpa: 14 },
  { id: 'scs_9_5', label: '9 - 5 MPa', value: 8.0, representativeUcsMpa: 7 },
  { id: 'scs_49_2', label: '4.90 - 2 MPa', value: 7.0, representativeUcsMpa: 3.5 },
  { id: 'scs_19_1', label: '1.90 - 1 MPa', value: 6.0, representativeUcsMpa: 1.5 },
  { id: 'scs_999_400k', label: '999 - 400 KPa', value: 5.0, representativeUcsMpa: 0.7 },
  { id: 'scs_399_200k', label: '399 - 200 KPa', value: 4.0, representativeUcsMpa: 0.3 },
  { id: 'scs_199_100k', label: '199 - 100 KPa', value: 3.0, representativeUcsMpa: 0.15 },
  { id: 'scs_99_50k', label: '99 - 50 KPa', value: 2.0, representativeUcsMpa: 0.075 },
  { id: 'scs_49_30k', label: '49 - 30 KPa', value: 1.0, representativeUcsMpa: 0.04 },
  { id: 'scs_le29k', label: '≤ 29 KPa', value: 0.0, representativeUcsMpa: 0.02 },
];

export interface ISystemScaleOption {
  id: 'bh_ge_250' | 'bh_190_130' | 'bh_120_080' | 'bh_070_050' | 'bh_le_040';
  label: string;
  undsSigmaVGeH: number;
  undsSigmaVLtH: number;
  sursValue: number;
}

export const ISYSTEM_SSE_OPTIONS: ISystemScaleOption[] = [
  { id: 'bh_ge_250', label: '≥ 2.50', undsSigmaVGeH: 0.8, undsSigmaVLtH: 1.0, sursValue: 1.0 },
  { id: 'bh_190_130', label: '1.90 - 1.30', undsSigmaVGeH: 0.85, undsSigmaVLtH: 0.95, sursValue: 0.95 },
  { id: 'bh_120_080', label: '1.20 - 0.80', undsSigmaVGeH: 0.9, undsSigmaVLtH: 0.9, sursValue: 0.9 },
  { id: 'bh_070_050', label: '0.70 - 0.50', undsSigmaVGeH: 0.95, undsSigmaVLtH: 0.85, sursValue: 0.85 },
  { id: 'bh_le_040', label: '≤ 0.40', undsSigmaVGeH: 1.0, undsSigmaVLtH: 0.8, sursValue: 0.8 },
];

export function matchSseIdFromBhRatio(bh: number): ISystemScaleOption['id'] {
  if (!Number.isFinite(bh) || bh <= 0) return 'bh_120_080';
  if (bh >= 2.2) return 'bh_ge_250';
  if (bh >= 1.25) return 'bh_190_130';
  if (bh >= 0.75) return 'bh_120_080';
  if (bh >= 0.45) return 'bh_070_050';
  return 'bh_le_040';
}

export function resolveSseFactor(
  sseId: ISystemScaleOption['id'] | undefined,
  structureType: ISystemStructureType,
  stressRegime: ISystemStressRegime
): number | null {
  if (!sseId) return null;
  const opt = ISYSTEM_SSE_OPTIONS.find((o) => o.id === sseId);
  if (!opt) return null;
  if (structureType === 'SurS') return opt.sursValue;
  return stressRegime === 'SIGMA_V_GE_SIGMA_H' ? opt.undsSigmaVGeH : opt.undsSigmaVLtH;
}

// ============================================================================
// TABLE 7: DYNAMIC FORCES IMPACT (DFi)
// ============================================================================

export const ISYSTEM_DFI_OPTIONS: ISystemSelectOption[] = [
  { id: 'dfi_el', label: '(< 0.05g) or [EL] or {I-II}', secondaryLabel: 'PGA_SD < 0.05g', tertiaryLabel: 'ERZ: Extremely Low · MSK I–II', value: 1.0 },
  { id: 'dfi_vl', label: '(0.06g - 0.10g) or [VL] or {III}', secondaryLabel: 'PGA_SD 0.06g–0.10g', tertiaryLabel: 'ERZ: Very Low · MSK III', value: 0.99 },
  { id: 'dfi_l', label: '(0.11g - 0.15g) or [L] or {IV}', secondaryLabel: 'PGA_SD 0.11g–0.15g', tertiaryLabel: 'ERZ: Low · MSK IV', value: 0.97 },
  { id: 'dfi_m', label: '(0.16g - 0.25g) or [M] or {V-VI}', secondaryLabel: 'PGA_SD 0.16g–0.25g', tertiaryLabel: 'ERZ: Moderate · MSK V–VI', value: 0.94 },
  { id: 'dfi_h', label: '(0.26g - 0.35g) or [H] or {VII-VIII}', secondaryLabel: 'PGA_SD 0.26g–0.35g', tertiaryLabel: 'ERZ: High · MSK VII–VIII', value: 0.9 },
  { id: 'dfi_vh', label: '(0.36g - 0.50g) or [VH] or {IX-X}', secondaryLabel: 'PGA_SD 0.36g–0.50g', tertiaryLabel: 'ERZ: Very High · MSK IX–X', value: 0.85 },
  { id: 'dfi_eh', label: '(> 0.50g) or [EH] or {XI-XII}', secondaryLabel: 'PGA_SD > 0.50g', tertiaryLabel: 'ERZ: Extremely High · MSK XI–XII', value: 0.75 },
];

export function matchDfiIdFromPgaSd(pgaSd: number): string {
  if (pgaSd < 0.055) return 'dfi_el';
  if (pgaSd <= 0.105) return 'dfi_vl';
  if (pgaSd <= 0.155) return 'dfi_l';
  if (pgaSd <= 0.255) return 'dfi_m';
  if (pgaSd <= 0.355) return 'dfi_h';
  if (pgaSd <= 0.505) return 'dfi_vh';
  return 'dfi_eh';
}

// ============================================================================
// TABLE 8 & TABLE 15: EXCAVATION TECHNIQUE IMPACT (ETi) & ViD Di-Class
// ============================================================================

export interface ISystemEtiOption extends ISystemSelectOption {
  etCode: string;
  ppvRangeLabel: string;
  diRangeLabel: string;
  diClass: string;
  vidLabel: string;
}

export const ISYSTEM_ETI_OPTIONS: ISystemEtiOption[] = [
  { id: 'eti_man_digg', label: '(ManDigg)', secondaryLabel: 'Manual Digging (No explosives/NonExBreak)', tertiaryLabel: 'PPV —', etCode: 'ManDigg', ppvRangeLabel: '-', diRangeLabel: '0', diClass: 'Di-01', vidLabel: 'Nil', value: 1.0 },
  { id: 'eti_me_nonex', label: '(ME/NonExBreak) or [< 2]', secondaryLabel: 'Mechanised Excavation / Non-Explosive Breaking', tertiaryLabel: 'PPV < 2 mm/s @ 20m', etCode: 'ME/NonExBreak', ppvRangeLabel: '< 2', diRangeLabel: '0.1 - 1', diClass: 'Di-02', vidLabel: 'Unscathed', value: 0.99 },
  { id: 'eti_resi_blast', label: '(ResiBlast) or [2 - 9]', secondaryLabel: 'Residential Blasting', tertiaryLabel: 'PPV 2–9 mm/s @ 20m', etCode: 'ResiBlast', ppvRangeLabel: '2 - 9', diRangeLabel: '1.1 - 2', diClass: 'Di-03', vidLabel: 'Unnoticeable', value: 0.98 },
  { id: 'eti_comm_blast', label: '(CommBlast) or [10 - 24]', secondaryLabel: 'Commercial Blasting', tertiaryLabel: 'PPV 10–24 mm/s @ 20m', etCode: 'CommBlast', ppvRangeLabel: '10 - 24', diRangeLabel: '2.1 - 3', diClass: 'Di-04', vidLabel: 'Negligible', value: 0.97 },
  { id: 'eti_ind_blast', label: '(IndBlast) or [25 - 59]', secondaryLabel: 'Industrial Blasting', tertiaryLabel: 'PPV 25–59 mm/s @ 20m', etCode: 'IndBlast', ppvRangeLabel: '25 - 59', diRangeLabel: '3.1 - 4', diClass: 'Di-05', vidLabel: 'Minor', value: 0.96 },
  { id: 'eti_infra_blast', label: '(InfraBlast) or [60 - 119]', secondaryLabel: 'Infrastructures Blasting', tertiaryLabel: 'PPV 60–119 mm/s @ 20m', etCode: 'InfraBlast', ppvRangeLabel: '60 - 119', diRangeLabel: '4.1 - 5', diClass: 'Di-06', vidLabel: 'Mild', value: 0.95 },
  { id: 'eti_ctld_blast', label: '(CtldBlast) or [120 - 449]', secondaryLabel: 'Controlled Blasting (Civil works)', tertiaryLabel: 'PPV 120–449 mm/s @ 20m', etCode: 'CtldBlast', ppvRangeLabel: '120 - 449', diRangeLabel: '5.1 - 10', diClass: 'Di-07', vidLabel: 'Moderate', value: 0.9 },
  { id: 'eti_mine_blast', label: '(MineBlast) or [450 - 499]', secondaryLabel: 'Mining Blasting', tertiaryLabel: 'PPV 450–499 mm/s @ 20m', etCode: 'MineBlast', ppvRangeLabel: '450 - 499', diRangeLabel: '10.1 - 20', diClass: 'Di-08', vidLabel: 'Major', value: 0.8 },
  { id: 'eti_prod_blast', label: '(ProdBlast) or [500 - 599]', secondaryLabel: 'Production Blasting', tertiaryLabel: 'PPV 500–599 mm/s @ 20m', etCode: 'ProdBlast', ppvRangeLabel: '500 - 599', diRangeLabel: '20.1 - 35', diClass: 'Di-09', vidLabel: 'Destructive', value: 0.65 },
  { id: 'eti_unctld_blast', label: '(UnCtldBlast) or [≥ 600]', secondaryLabel: 'Un-Controlled Blasting', tertiaryLabel: 'PPV ≥ 600 mm/s @ 20m', etCode: 'UnCtldBlast', ppvRangeLabel: '≥ 600', diRangeLabel: '35.1 - 50 & 50+', diClass: 'Di-10', vidLabel: 'Catastrophic', value: 0.5 },
];

export function matchEtiIdFromPpv(ppv: number): string {
  if (ppv < 2) return 'eti_me_nonex';
  if (ppv <= 9) return 'eti_resi_blast';
  if (ppv <= 24) return 'eti_comm_blast';
  if (ppv <= 59) return 'eti_ind_blast';
  if (ppv <= 119) return 'eti_infra_blast';
  if (ppv <= 449) return 'eti_ctld_blast';
  if (ppv <= 499) return 'eti_mine_blast';
  if (ppv <= 599) return 'eti_prod_blast';
  return 'eti_unctld_blast';
}

// ============================================================================
// TABLES 9–12: (I)-CLASS & SPECIAL (I)-CLASS HEXAD RECOMMENDATIONS
// ============================================================================

export type ISystemClassId =
  | '(I)-01'
  | '(I)-02'
  | '(I)-03'
  | '(I)-04'
  | '(I)-05'
  | '(I)-06'
  | '(I)-07'
  | '(I)-08'
  | '(I)-09'
  | '(I)-10';

export interface ISystemClassHexad {
  classId: string;
  rangeLabel: string;
  qualityLabel: string;
  colorHex: string;
  ssCode: string;
  etCode: string;
  itCode: string;
  ptCode: string;
  ftCode: string;
  drText: string;
  shotcreteThicknessMm: number;
  boltDiameterMm: number;
  anchorOrBoltMode: 'None' | 'Individual' | 'Spot' | 'Systematic';
}

export const ISYSTEM_UNDS_TABLE9: Record<ISystemClassId, ISystemClassHexad> = {
  '(I)-01': {
    classId: '(I)-01',
    rangeLabel: '100 - 91',
    qualityLabel: 'Exceptional / Intact Massive Ground',
    colorHex: '#059669',
    ssCode: 'Scaling',
    etCode: 'FF, ME/DnB, PL',
    itCode: 'Nil',
    ptCode: "Avoid: 'UnCtldBlast'",
    ftCode: 'TSP/PH100.BH.L',
    drText: 'Active load configuration, SPL and/or SFL not required',
    shotcreteThicknessMm: 0,
    boltDiameterMm: 0,
    anchorOrBoltMode: 'None',
  },
  '(I)-02': {
    classId: '(I)-02',
    rangeLabel: '90 - 81',
    qualityLabel: 'Excellent Ground',
    colorHex: '#10B981',
    ssCode: 'Scaling, IndiB25',
    etCode: 'FF, ME/DnB, PL',
    itCode: 'Nil',
    ptCode: "Avoid: 'UnCtldBlast'",
    ftCode: 'TSP/PH100.BH.L',
    drText: 'Active load configuration, SPL and/or SFL not required',
    shotcreteThicknessMm: 0,
    boltDiameterMm: 25,
    anchorOrBoltMode: 'Individual',
  },
  '(I)-03': {
    classId: '(I)-03',
    rangeLabel: '80 - 71',
    qualityLabel: 'Very Good Ground',
    colorHex: '#22C55E',
    ssCode: 'Scaling, SpotB25',
    etCode: 'FF, ME/DnB, PL',
    itCode: 'Nil',
    ptCode: "Avoid: 'UnCtldBlast'",
    ftCode: 'TSP/PH100.BH.L',
    drText: 'Active load configuration, SPL and/or SFL not required',
    shotcreteThicknessMm: 0,
    boltDiameterMm: 25,
    anchorOrBoltMode: 'Spot',
  },
  '(I)-04': {
    classId: '(I)-04',
    rangeLabel: '70 - 61',
    qualityLabel: 'Good Ground',
    colorHex: '#84CC16',
    ssCode: 'Scaling, SpotB25, PatchPS50',
    etCode: 'FF, ME/DnB, PL',
    itCode: '3DMS@400m',
    ptCode: "Avoid: 'ProdBlast/UnCtldBlast'",
    ftCode: 'TSP/PH100.BH.L',
    drText: 'Active load configuration, SFL not required',
    shotcreteThicknessMm: 50,
    boltDiameterMm: 25,
    anchorOrBoltMode: 'Spot',
  },
  '(I)-05': {
    classId: '(I)-05',
    rangeLabel: '60 - 51',
    qualityLabel: 'Fair / Moderate Ground',
    colorHex: '#EAB308',
    ssCode: 'Scaling, SpotB32/SysHB25.LS, PS50, PSFS50, RDH54.L',
    etCode: 'FF, ME/DnB, PL',
    itCode: '3DMS@200m',
    ptCode: "Avoid: 'ProdBlast/UnCtldBlast'",
    ftCode: 'TSP/PH100.BH.L/PH54.EC.L',
    drText: 'Load configuration to be maintained as active, SFL not required',
    shotcreteThicknessMm: 50,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Spot',
  },
  '(I)-06': {
    classId: '(I)-06',
    rangeLabel: '50 - 41',
    qualityLabel: 'Marginal / Fair-to-Poor Ground',
    colorHex: '#F59E0B',
    ssCode: 'Scaling, SysB32.L.S/SysHB32.L.S, FRS100, FRFS50, RDH54.L',
    etCode: 'HnB/(FF if ≤ 45 m²), ME/DnB, PL',
    itCode: '3DMS@100m, StrainM@300m',
    ptCode: "Avoid: 'ProdBlast/UnCtldBlast'",
    ftCode: 'TSP/PH100.BH.L/PH54.EC.L',
    drText: 'Load configuration to be maintained as active',
    shotcreteThicknessMm: 100,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
  '(I)-07': {
    classId: '(I)-07',
    rangeLabel: '40 - 31',
    qualityLabel: 'Poor Ground',
    colorHex: '#F97316',
    ssCode: 'Scaling, CPS32.L.S/FP32.250.L.X1, SysB32.L.S/SysHB32.L.S, LG25.20.150.1000-, FRS200, FRFS150, RDH54.L',
    etCode: 'HnB/(FF if ≤ 35 m²), ME/NonExBreak/DnB, PL',
    itCode: '3DMS@75m, StrainM@250m, PressC/LoadC@300m',
    ptCode: "Apply: 'CPS', Avoid: 'MineBlast/ProdBlast/UnCtldBlast'",
    ftCode: 'TSP/PH100.BH.L/PH54.EC.L',
    drText: 'Critical load bearing capacity',
    shotcreteThicknessMm: 200,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
  '(I)-08': {
    classId: '(I)-08',
    rangeLabel: '30 - 21',
    qualityLabel: 'Very Poor Ground',
    colorHex: '#EF4444',
    ssCode: 'FP32.200.L.X1/FP76.250.L.X1/PR100.300.L.X1, SysLB32.L.S, LG32.25.180.1000/RigidR150UC23.1000-, FRS225/FRC225, FaceButt.L, FRFS200, RDH54.L+CF',
    etCode: 'PSE, ME/NonExBreak, PL',
    itCode: '3DMS@50m, StrainM@200m, PressC/LoadC@250m, SingleRodE@400m',
    ptCode: "Apply: 'FP/PR, maintain buttress', Avoid: 'FF & DnB'",
    ftCode: 'TSP/PH54.EC.L',
    drText: "Passive load configuration, Sensitive to: 'scale, unsupported span, & stand-up time'",
    shotcreteThicknessMm: 225,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
  '(I)-09': {
    classId: '(I)-09',
    rangeLabel: '20 - 11',
    qualityLabel: 'Extremely Poor Ground',
    colorHex: '#DC2626',
    ssCode: 'PR100.250.L.X1/FP76.200.L.X1/FP32.200.L.X2, FaceB25.L.S/FaceP300-, FaceButt.L, PreG/I, RigidR150UC23.750-+RingC, SysN32.L.S, FRS225/FRC225, FRFS200, RDH54.L+CF',
    etCode: 'PSD, ME, PL',
    itCode: '3DMS@25m, StrainM@150m, PressC/LoadC@200m, MultiRodE@400m, StrainG@500m',
    ptCode: "Apply: 'PreG/I & PR/FP, maintain buttress', Avoid: 'FF, NonExBreak/DnB, & ductile SS'",
    ftCode: 'TSP/PH54.EC.L',
    drText: "Passive load configuration, Sensitive to: 'scale, unsupported span, & stand-up time'",
    shotcreteThicknessMm: 225,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
  '(I)-10': {
    classId: '(I)-10',
    rangeLabel: '10 - 0',
    qualityLabel: 'Exceptionally Poor / Running Ground',
    colorHex: '#991B1B',
    ssCode: 'PR100.200.L.X1/FP76.200.L.X2, PreG/I, PostG/I, FaceB32.L.S/FaceP300-, FaceButt.L, RigidR200UC46.500-+RingC, SysN32.L.S, FRS250/FRC250, FRFS225, (RDH54.L, WDH54.L)+CF',
    etCode: 'PSD, ME, PL',
    itCode: '3DMS@15m, StrainM@100m, PressC/LoadC@150m, MultiRodE@300m, StrainG@400m, DIC@25m',
    ptCode: "Apply: 'PreG/I & PR, maintain buttress', Avoid: 'FF, NonExBreak/DnB, & ductile SS'",
    ftCode: 'TSP/PH54.EC.L',
    drText: "Passive load configuration, Sensitive to: 'scale, unsupported span, & stand-up time'",
    shotcreteThicknessMm: 250,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
};

export const ISYSTEM_SURS_TABLE10: Record<ISystemClassId, ISystemClassHexad> = {
  '(I)-01': {
    classId: '(I)-01',
    rangeLabel: '100 - 91',
    qualityLabel: 'Exceptional / Permanently Stable Surface',
    colorHex: '#059669',
    ssCode: 'Scaling',
    etCode: '(PreS, DD12000-), (ProdBlast, PD6000-)',
    itCode: 'Nil',
    ptCode: "Avoid: 'UnCtldBlast'",
    ftCode: 'VPH54.L',
    drText: 'Permanent stable condition, SPL and/or SFL not required',
    shotcreteThicknessMm: 0,
    boltDiameterMm: 0,
    anchorOrBoltMode: 'None',
  },
  '(I)-02': {
    classId: '(I)-02',
    rangeLabel: '90 - 81',
    qualityLabel: 'Excellent Surface Ground',
    colorHex: '#10B981',
    ssCode: 'Scaling, IndiB25',
    etCode: '(PreS, DD12000-), (ProdBlast, PD4000-)',
    itCode: 'Nil',
    ptCode: "Avoid: 'UnCtldBlast'",
    ftCode: 'VPH54.L',
    drText: "Check against 'plain failure criteria', SPL and/or SFL not required",
    shotcreteThicknessMm: 0,
    boltDiameterMm: 25,
    anchorOrBoltMode: 'Individual',
  },
  '(I)-03': {
    classId: '(I)-03',
    rangeLabel: '80 - 71',
    qualityLabel: 'Very Good Surface Ground',
    colorHex: '#22C55E',
    ssCode: 'Scaling, SpotB25',
    etCode: '(PreS, DD9000-), (ProdBlast, PD4000-)',
    itCode: 'Nil',
    ptCode: "Avoid: 'UnCtldBlast'",
    ftCode: 'VPH54.L',
    drText: "Check against 'plain/wedge failure criteria', SPL and/or SFL not required",
    shotcreteThicknessMm: 0,
    boltDiameterMm: 25,
    anchorOrBoltMode: 'Spot',
  },
  '(I)-04': {
    classId: '(I)-04',
    rangeLabel: '70 - 61',
    qualityLabel: 'Good Surface Ground',
    colorHex: '#84CC16',
    ssCode: 'Scaling, SpotB25/SpotA25, PatchHEAM/PatchWeldM, DH54.L',
    etCode: '(PreS, DD9000-), (ProdBlast, PD3000-)',
    itCode: '3DMS@200m',
    ptCode: "Avoid: 'ProdBlast/UnCtldBlast'",
    ftCode: 'VPH54.L',
    drText: "Check against 'plain/wedge failure & rock fall criteria', SPL and/or SFL not required",
    shotcreteThicknessMm: 0,
    boltDiameterMm: 25,
    anchorOrBoltMode: 'Spot',
  },
  '(I)-05': {
    classId: '(I)-05',
    rangeLabel: '60 - 51',
    qualityLabel: 'Fair / Moderate Surface Ground',
    colorHex: '#EAB308',
    ssCode: 'Scaling, SpotB32/SpotA32, HEAM/WeldM, DH54.L',
    etCode: '(PreS, DD6000-), (ProdBlast, PD3000-)',
    itCode: '3DMS@150m',
    ptCode: "Protect crest with FRS to prevent increment in pore water pressure, Avoid: 'ProdBlast/UnCtldBlast, & bulk removal of toe'",
    ftCode: 'ERT/VPH54.L',
    drText: "Check against 'plain/wedge/toppling failure & rock fall criteria', SFL not required",
    shotcreteThicknessMm: 50,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Spot',
  },
  '(I)-06': {
    classId: '(I)-06',
    rangeLabel: '50 - 41',
    qualityLabel: 'Marginal Surface Ground',
    colorHex: '#F59E0B',
    ssCode: 'Scaling, SysA25.L.S, FRS150, DH54.L',
    etCode: '(PreS, DD6000-), (ProdBlast, PD2000-)',
    itCode: '3DMS@75m, IncM@500m',
    ptCode: "Cover slope crest with WPM & FRS at a width equal to height to help prevention of tension crack generation, Avoid: 'ProdBlast/UnCtldBlast, surcharge at crest, & toe lightening'",
    ftCode: 'ERT/VPH54.L',
    drText: "Check against 'plain/wedge/toppling failure & rock fall criteria'",
    shotcreteThicknessMm: 150,
    boltDiameterMm: 25,
    anchorOrBoltMode: 'Systematic',
  },
  '(I)-07': {
    classId: '(I)-07',
    rangeLabel: '40 - 31',
    qualityLabel: 'Poor Surface Ground',
    colorHex: '#F97316',
    ssCode: 'Scaling, SysA32.L.S, FRS250, PostG/I, DH54.L',
    etCode: 'ME/NonExBreak',
    itCode: '3DMS@25m, IncM@400m',
    ptCode: "Cover slope crest with WPM & FRS at a width equal to height to help prevention of tension crack generation, Avoid: 'ProdBlast/UnCtldBlast, sharp/tall slope, short berm, surcharge at crest, & toe lightening'",
    ftCode: 'ERT/SRT/VPH54.L',
    drText: "Check against 'plain/wedge/toppling failure & rock fall criteria'",
    shotcreteThicknessMm: 250,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
  '(I)-08': {
    classId: '(I)-08',
    rangeLabel: '30 - 21',
    qualityLabel: 'Very Poor Surface Ground',
    colorHex: '#EF4444',
    ssCode: 'RWall-SolP/FRS300/FRC300, SysN32.L.S, WH54.L+CF',
    etCode: 'PSE, ME',
    itCode: '3DMS@10m, IncM@300m',
    ptCode: "Cover slope crest with WPM & FRS at a width equal to height to help prevention of tension crack generation, Avoid: 'NonExBreak/DnB, sharp/tall slope, short berm, & surcharge at crest'",
    ftCode: 'MASW/SRT/ERT/VPH54.L',
    drText: "Check against 'circular failure criteria'",
    shotcreteThicknessMm: 300,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
  '(I)-09': {
    classId: '(I)-09',
    rangeLabel: '20 - 11',
    qualityLabel: 'Extremely Poor Surface Ground',
    colorHex: '#DC2626',
    ssCode: 'DWall-TanP/FRS350/FRC350, SysN32.L.S, WH54.L+CF',
    etCode: 'PSE/OC, ME',
    itCode: '3DMS@10m, IncM@200m, DIC',
    ptCode: "Avoid: 'NonExBreak/DnB, unretained wall/s, & surcharge at crest'",
    ftCode: 'MASW/SRT/VPH54.L',
    drText: "Check against 'circular failure criteria'",
    shotcreteThicknessMm: 350,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
  '(I)-10': {
    classId: '(I)-10',
    rangeLabel: '10 - 0',
    qualityLabel: 'Exceptionally Poor / Unstable Soil-Slope',
    colorHex: '#991B1B',
    ssCode: 'DWall-SecP/FRS400/FRC400, SysN32.L.S, WH54.L+CF',
    etCode: 'PSE/OC, ME',
    itCode: '3DMS@10m, IncM@150m, DIC',
    ptCode: "Avoid: 'NonExBreak/DnB, unretained wall/s, & surcharge at crest'",
    ftCode: 'MASW/SRT/VPH54.L',
    drText: "Check against 'circular failure criteria'",
    shotcreteThicknessMm: 400,
    boltDiameterMm: 32,
    anchorOrBoltMode: 'Systematic',
  },
};

export interface ISystemSpecialClassHexad {
  specialId: '(I)-BP' | '(I)-TD' | '(I)-VP';
  title: string;
  structureType: ISystemStructureType;
  ssCode: string;
  etCode: string;
  itCode: string;
  ptCode: string;
  ftCode: string;
  drText: string;
}

export const ISYSTEM_SPECIAL_CLASSES: ISystemSpecialClassHexad[] = [
  {
    specialId: '(I)-BP',
    title: 'Burst Prone (Table 11 — Underground)',
    structureType: 'UndS',
    ssCode: 'Scaling, SysDB25.L.S/ConeB25.L.S/YieldB25.L.S, FRS150, SRH100.L.S.X1, HEAM/CableL+WeldM, FRFS50',
    etCode: 'HnB, ME/DnB, PL',
    itCode: '3DMS@25m, StrainM@100m, PressC/LoadC@300m, MultiRodE@600m',
    ptCode: "Avoid: 'ProdBlast/UnCtldBlast, rigid SS, & naked faces'",
    ftCode: 'TSP/PH100.BH.L',
    drText: 'Bursting initiation time and depth of plastic zone around periphery to be measured (see Appendix 4)',
  },
  {
    specialId: '(I)-TD',
    title: 'Time Dependent / SSH (Table 11 — Underground)',
    structureType: 'UndS',
    ssCode: 'Mild-Severe SSH: YieldR1000+RingC, SRH100+.L.S.X2, YieldFRS200/YieldFRC200, LSC, SysDB25.L.S | Minor SSH: RigidR200UC46.1000-+RingC, FRS200/FRC200+SRH100.L.S.X1+SysLB32.L.S',
    etCode: 'HnB, ME, PL',
    itCode: '3DMS@10m, StrainM@100m, PressC/LoadC@150m, MultiRodE@300m, StrainG@400m, DIC@25m',
    ptCode: "Apply: 'SRH, SysLB for Minor SSH' · Avoid: 'FF, DnB, rigid SS, & SysLB for Mild-Severe SSH'",
    ftCode: 'TSP/PH100.BH.L',
    drText: 'Nonuniform deformation, load relaxation, scale sensitive (see Appendix 4 SSH-Class & SRH)',
  },
  {
    specialId: '(I)-VP',
    title: 'Visco-elasto-Plastic / Flowing (Table 11 — Underground)',
    structureType: 'UndS',
    ssCode: 'BulkH300+, FaceP300-, PR100.150.L.X1, PreI/JetG/PreF, PostG/I, RigidR200UC46.500-+RingC, FRS300/FRC300, FRFS275, (RDH54.L, WDH54.L, ADH54.L)+CF',
    etCode: 'PSD, ME, PL',
    itCode: '3DMS@10m, StrainM@100m, PressC/LoadC@150m, MultiRodE@400m, StrainG@400m, DIC@25m',
    ptCode: "Apply: 'PreG/I & PR, maintain buttress' · Strictly Avoid: 'FF, NonExBreak/DnB, ductile SS, & build-up of hydrostatic pressure/thrust at face'",
    ftCode: 'TSP/PH54.EC.L',
    drText: "Passive load configuration, Sensitive to: 'scale, unsupported span, & stand-up time'",
  },
  {
    specialId: '(I)-VP',
    title: 'Visco-elasto-Plastic / Liquefaction-Prone (Table 12 — Surface)',
    structureType: 'SurS',
    ssCode: 'JetG/PreG/I/PreF, DWall-SecP/TanP, WH54.L+CF',
    etCode: 'PSE/OC, ME',
    itCode: '3DMS@10m, DIC',
    ptCode: "Apply PreG/I/Freezing · Strictly Avoid: 'NonExBreak/DnB, unretained wall/s, & surcharge at crest'",
    ftCode: 'MASW/VPH54.L',
    drText: 'Liquefaction prone, vibration sensitive, high passive lateral load configuration in design of retaining structure, long term consideration in time dependent behaviour',
  },
];

// ============================================================================
// SECTION 10: NOMENCLATURE DICTIONARY FOR DECODING MEASURES
// ============================================================================

export const ISYSTEM_NOMENCLATURE_GLOSSARY: Array<{ code: string; meaning: string; formulaNote?: string }> = [
  { code: '3DMS', meaning: '3D Monitoring Station using Bi-Reflex Targets (3, 5, or 7 BRTs)' },
  { code: 'ADH', meaning: 'Axial Drainage Hole/s — NX hole (54.7 mm) parallel to tunnel axis, with Collar Filtration (CF)', formulaNote: 'L ≤ 1.5D' },
  { code: 'BH', meaning: 'Blind Hole — triangular patterned probing parallel to tunnel axis, 100+ mm diameter', formulaNote: 'L = 2D' },
  { code: 'BulkH', meaning: 'Bulk Head — shotcrete/concrete plug across whole face section', formulaNote: 'L ≤ 0.15D' },
  { code: 'CF', meaning: "Collar Filtration — filtration of drainage holes' outlet to stop debris/fines discharge" },
  { code: 'ConeB', meaning: 'Cone Bolts — oriented/radial ductile cone bolts', formulaNote: 'L = 0.5D, S = 0.3L' },
  { code: 'CPS', meaning: 'Crown Periphery Spiling — SN umbrella at 5–30°', formulaNote: 'L = 0.7D' },
  { code: 'DD', meaning: 'Drilling Depth for pre-excavation splitting (mm)' },
  { code: 'DH', meaning: 'Drainage Hole/s — upward NX hole in slope/bench (w/- or w/o casing)', formulaNote: 'L = 1.5H' },
  { code: 'DIC', meaning: 'Digital Image Correlation full-field deformation monitoring' },
  { code: 'DL', meaning: 'Drilling Length of blastholes', formulaNote: 'DL = 1.1 × PL' },
  { code: 'DnB', meaning: 'Drill and Blast — controlled blast using designed drilling pattern' },
  { code: 'DWall', meaning: 'Diaphragm Wall retaining system (TanP: Tangent Piling, SecP: Secant Piling)' },
  { code: 'EC', meaning: 'Exploratory Coring — single NX hole parallel to tunnel axis', formulaNote: 'L = 3D' },
  { code: 'ERT', meaning: 'Electrical Resistivity Tomography' },
  { code: 'FaceB', meaning: 'Face Bolting — fibreglass dowels or SDA bolts perpendicular to face', formulaNote: 'L = D, S ≤ 0.3L' },
  { code: 'FaceButt', meaning: 'Face Buttress — keeping part of face in place to absorb face pressure', formulaNote: 'L ≥ 0.25D (if D ≥ 6 m)' },
  { code: 'FaceP', meaning: 'Face Plug — shotcrete at face to plug debris discharge outlet', formulaNote: 'L ≤ 0.05D' },
  { code: 'FF', meaning: 'Full Face excavation' },
  { code: 'FP', meaning: 'Fore Poling — umbrella using perforated/blind SDA', formulaNote: 'L = 0.7D to D' },
  { code: 'FRC / FRS', meaning: 'Fibre Reinforced Concrete / Fibre Reinforced Shotcrete (number = thickness mm)' },
  { code: 'FRFS', meaning: 'Fibre Reinforced Face Sealing (number = thickness mm)' },
  { code: 'HEAM', meaning: 'High Energy Absorption Mesh — protective mesh over shotcrete against dynamic/impact loads' },
  { code: 'HnB', meaning: 'Heading and Benching excavation method to control scale effect' },
  { code: 'IncM', meaning: 'Inclinometer/s for slope/wall lateral movement monitoring' },
  { code: 'IndiB', meaning: 'Individual Bolting — oriented in very limited number' },
  { code: 'JetG', meaning: 'Jet Grouting pre-support' },
  { code: 'LCN', meaning: 'Longitudinal Compression Niche in Yield Support System' },
  { code: 'LG', meaning: 'Lattice Girder (e.g. 32mm intrados, 2×25mm extrados, 180mm depth, ≤1000mm spacing)' },
  { code: 'LSC', meaning: 'Longitudinal / Liner Stress Controller (yield element)' },
  { code: 'MASW', meaning: 'Multichannel Analysis of Surface Waves (geophysical characterisation)' },
  { code: 'ME', meaning: 'Mechanised Excavation (TBM, Roadheader, Excavator, or Hydraulic Hammer)' },
  { code: 'MultiRodE', meaning: 'Multiple Rod Extensometer (recommended measuring points @ 2, 4, 6 m)' },
  { code: 'NonExBreak', meaning: 'Non-Explosive Breaking using expansive materials' },
  { code: 'OC', meaning: 'Open Cut excavation' },
  { code: 'PD', meaning: 'Pull Depth for surface bench blasting (mm)' },
  { code: 'PH', meaning: 'Probe Hole (BH blind hole L=2D or EC exploratory coring L=3D)' },
  { code: 'PL', meaning: 'Pull Length (mm) for tunnel face advance', formulaNote: 'PL = 0.5 × D × ((I)/100)' },
  { code: 'PostG/I', meaning: 'Post-excavation Grouting/Injection (consolidation/solidification)' },
  { code: 'PR', meaning: 'Pipe Roofing — perforated/blind steel pipe umbrella (≥100 mm dia)', formulaNote: 'L = 0.7D to D' },
  { code: 'PreF', meaning: 'Pre-Excavation Freezing of face or excavation periphery' },
  { code: 'PreG/I', meaning: 'Pre-excavation Grouting/Injection (cement/mineral/chemical)' },
  { code: 'PreS', meaning: 'Pre-excavation Splitting (presplitting)' },
  { code: 'PressC/LoadC', meaning: 'Pressure Cell / Load Cell instrumentation' },
  { code: 'PS / PSFS', meaning: 'Plain Shotcrete / Plane Shotcrete Face Sealing (50 mm)' },
  { code: 'PSD / PSE', meaning: 'Partial-Sequential Digging / Partial-Sequential Excavation (pilot + enlargement)' },
  { code: 'RDH', meaning: 'Radial Drainage Hole/s — NX holes around opening perimeter', formulaNote: 'L ≤ D' },
  { code: 'RigidR', meaning: 'Rigid Ribs — heavy steel H-beam ribs (e.g. 150UC23 or 200UC46) + RingC invert closure' },
  { code: 'RingC', meaning: 'Ring Closure / Invert closure' },
  { code: 'RWall-SolP', meaning: 'Retaining Wall with Soldier Piling (or driven/bored piles)' },
  { code: 'SingleRodE', meaning: 'Single Rod Extensometer (measuring point @ 3 m recommended)' },
  { code: 'SpotA / SpotB', meaning: 'Spot Anchoring / Spot Bolting' },
  { code: 'SRH', meaning: 'Stress Release Hole/s — large 100–300 mm radial naked holes for SSH/BP stress relief', formulaNote: 'L = D' },
  { code: 'SRT', meaning: 'Seismic Refraction Tomography' },
  { code: 'StrainG / StrainM', meaning: 'Strain Gauge / Strain Meter' },
  { code: 'SysA', meaning: 'Systematic Anchoring perpendicular to slope face', formulaNote: 'L = 0.5H, S = 0.3L' },
  { code: 'SysB', meaning: 'Systematic Radial Bolting', formulaNote: 'Eq 25: L = D×(100-(I))/100 or Table 21: 0.5D; S = 0.3L' },
  { code: 'SysDB', meaning: 'Systematic Dynamic Bolts for stressed/burst-prone/SSH ground', formulaNote: 'L = 0.5D (or Eq 25), S = 0.3L' },
  { code: 'SysHB', meaning: 'Systematic Horn Bolting oriented 30–45° ahead above tunnel SPL crown', formulaNote: 'L = 0.7D, S ≤ 0.3L' },
  { code: 'SysLB', meaning: 'Systematic Long Bolting (radial long bolts)', formulaNote: 'L = 0.7D (or Eq 25), S = 0.3L' },
  { code: 'SysN', meaning: 'Systematic Nailing (radial bolts/nails)', formulaNote: 'L = D (or H), S = 0.3L' },
  { code: 'TSP', meaning: 'Tunnel Seismic Prediction' },
  { code: 'VPH', meaning: 'Vertical Probe Hole (NX blind/coring vertical exploration)', formulaNote: 'L = 0.5H' },
  { code: 'WDH', meaning: 'Wing Drainage Holes at 30–45° ahead of face', formulaNote: 'L ≤ 2D' },
  { code: 'WeldM', meaning: 'Weld Mesh (over shotcrete or shotcrete reinforcement)' },
  { code: 'WH', meaning: 'Weep Holes — upward angled NX weeps in retaining/slope walls', formulaNote: 'L = H' },
  { code: 'WPM', meaning: 'Waterproofing Membrane / impermeable geomembrane sealing crest against tension-crack water ingress' },
  { code: 'YieldB / YieldR / YieldFRS', meaning: 'Yielding Bolts / Sliding TH or H Yield Ribs / Yield Fibre Reinforced Shotcrete' },
];

// ============================================================================
// ANCILLARY TYPES & CALCULATORS (APPENDICES 1, 2, 3, 4, 6)
// ============================================================================

export interface ISystemGcdCalculation {
  qwLitPerMin: number;
  gcd: number;
  conductivityCode: 'VH' | 'H' | 'M+' | 'M-' | 'L' | 'VL';
  conductivityLabel: string;
  solidificationCode: 'VP' | 'P' | 'F' | 'G' | 'VG' | 'E';
  solidificationLabel: string;
  suggestedHgcId: string;
}

export function calculateGcdTest(params: {
  vwLitres: number;
  tiMinutes: number;
  pmMpa: number;
  liMeters: number;
}): ISystemGcdCalculation {
  const vw = Math.max(0, Number(params.vwLitres) || 0);
  const ti = Math.max(0.01, Number(params.tiMinutes) || 1);
  const pm = Math.max(0, Number(params.pmMpa) || 0);
  const li = Math.max(0.01, Number(params.liMeters) || 1);

  const qw = vw / ti;
  const gcd = qw / Math.max(0.01, pm + li);

  let conductivityCode: ISystemGcdCalculation['conductivityCode'] = 'VL';
  let conductivityLabel = 'Very Low (VL)';
  let solidificationCode: ISystemGcdCalculation['solidificationCode'] = 'E';
  let solidificationLabel = 'Excellent (E)';

  // Appendix 1 special notes: if pressure < 0.20 MPa -> VH / VP; if rapidly > 1 MPa -> VL / E
  if (pm > 0 && pm < 0.2 && vw > 0) {
    conductivityCode = 'VH';
    conductivityLabel = 'Very High (VH — Pressure < 0.20 MPa)';
    solidificationCode = 'VP';
    solidificationLabel = 'Very Poor (VP)';
  } else if (gcd > 100) {
    conductivityCode = 'VH';
    conductivityLabel = 'Very High (VH)';
    solidificationCode = 'VP';
    solidificationLabel = 'Very Poor (VP)';
  } else if (gcd >= 51) {
    conductivityCode = 'H';
    conductivityLabel = 'High (H)';
    solidificationCode = 'P';
    solidificationLabel = 'Poor (P)';
  } else if (gcd >= 16) {
    conductivityCode = 'M+';
    conductivityLabel = 'Medium (M⁺)';
    solidificationCode = 'F';
    solidificationLabel = 'Fair (F)';
  } else if (gcd >= 6) {
    conductivityCode = 'M-';
    conductivityLabel = 'Moderate (M⁻)';
    solidificationCode = 'G';
    solidificationLabel = 'Good (G)';
  } else if (gcd >= 1) {
    conductivityCode = 'L';
    conductivityLabel = 'Low (L)';
    solidificationCode = 'VG';
    solidificationLabel = 'Very Good (VG)';
  }

  let suggestedHgcId = 'hgc_dry';
  if (gcd >= 100) suggestedHgcId = 'hgc_burst';
  else if (gcd >= 50) suggestedHgcId = 'hgc_gush';
  else if (gcd >= 25) suggestedHgcId = 'hgc_flow';
  else if (gcd >= 15) suggestedHgcId = 'hgc_shower';
  else if (gcd >= 10) suggestedHgcId = 'hgc_drip';
  else if (gcd >= 7) suggestedHgcId = 'hgc_wet';
  else if (gcd >= 5) suggestedHgcId = 'hgc_leak';
  else if (gcd >= 3) suggestedHgcId = 'hgc_moist';
  else if (gcd >= 2) suggestedHgcId = 'hgc_damp';
  else if (gcd >= 1) suggestedHgcId = 'hgc_humid';

  return {
    qwLitPerMin: Number(qw.toFixed(2)),
    gcd: Number(gcd.toFixed(2)),
    conductivityCode,
    conductivityLabel,
    solidificationCode,
    solidificationLabel,
    suggestedHgcId,
  };
}

export const USBM_SITE_CONSTANTS_TABLE14 = [
  { id: 'hard_free', label: 'Hard Rock · Free Face', c1: 500, c2: -1.6 },
  { id: 'avg_free', label: 'Average Rock · Free Face', c1: 1140, c2: -1.6 },
  { id: 'heavily_confined', label: 'Hard-Average Rock · Heavily Confined', c1: 5000, c2: -1.6 },
];

export function predictUsbmPpv(params: {
  c1: number;
  c2: number;
  distanceM: number;
  maxChargePerDelayKg: number;
}): number {
  const c1 = Math.max(1, Number(params.c1) || 1140);
  const c2 = Number.isFinite(params.c2) ? Number(params.c2) : -1.6;
  const dist = Math.max(0.5, Number(params.distanceM) || 20);
  const cpd = Math.max(0.01, Number(params.maxChargePerDelayKg) || 1);
  const scaledDist = dist / Math.sqrt(cpd);
  const ppv = c1 * Math.pow(scaledDist, c2);
  return Number(ppv.toFixed(2));
}

export function classifyGcefVid(gcef: number): string {
  if (gcef <= 1.0) return 'Nil';
  if (gcef <= 1.01) return 'Unscathed';
  if (gcef <= 1.05) return 'Unnoticeable';
  if (gcef <= 1.1) return 'Negligible';
  if (gcef <= 1.2) return 'Minor';
  if (gcef <= 1.5) return 'Mild';
  if (gcef <= 2.0) return 'Moderate';
  if (gcef <= 5.0) return 'Major';
  if (gcef <= 15.0) return 'Destructive';
  return 'Catastrophic';
}

export function classifyHcfVid(hcfPct: number): string {
  if (hcfPct >= 100) return 'Nil';
  if (hcfPct >= 90) return 'Unscathed';
  if (hcfPct >= 80) return 'Unnoticeable';
  if (hcfPct >= 60) return 'Negligible';
  if (hcfPct >= 40) return 'Minor';
  if (hcfPct >= 20) return 'Mild';
  if (hcfPct >= 10) return 'Moderate';
  if (hcfPct >= 5) return 'Major';
  if (hcfPct >= 2.5) return 'Destructive';
  return 'Catastrophic';
}

export interface ISystemSshAssessment {
  sshClass: 'Non-SSH' | 'Minor' | 'Mild' | 'Severe';
  convergencePct: number;
  brtsPer3dms: number;
  monitoringFrequency: string;
  minMonitoringMonths: number;
  stationSpacingM: number;
  recommendedSystem: string;
}

export function evaluateSshConvergence(convergenceMm: number, openingDimensionDmm: number): ISystemSshAssessment {
  const c = Math.max(0, Number(convergenceMm) || 0);
  const d = Math.max(1000, Number(openingDimensionDmm) || 8000);
  const t1 = (0.5 * d) / 100;
  const t2 = (2 * d) / 100;
  const t3 = (4 * d) / 100;
  const convergencePct = Number(((c / d) * 100).toFixed(2));

  if (c <= t1) {
    return {
      sshClass: 'Non-SSH',
      convergencePct,
      brtsPer3dms: 3,
      monitoringFrequency: 'Per (I)-Class Table 9–12',
      minMonitoringMonths: 0,
      stationSpacingM: 50,
      recommendedSystem: 'Standard (I)-Class support',
    };
  }
  if (c <= t2) {
    return {
      sshClass: 'Minor',
      convergencePct,
      brtsPer3dms: 3,
      monitoringFrequency: 'Once a fortnight',
      minMonitoringMonths: 6,
      stationSpacingM: 15,
      recommendedSystem: 'SRH Stage I (100–300 mm naked holes, L = D, S = 2000 mm) or CYSS',
    };
  }
  if (c <= t3) {
    return {
      sshClass: 'Mild',
      convergencePct,
      brtsPer3dms: 5,
      monitoringFrequency: 'Once a week',
      minMonitoringMonths: 9,
      stationSpacingM: 10,
      recommendedSystem: 'SRH Stage II (L = D, S = 2000 mm) + FRS + LG (for (I)-07) + YieldB',
    };
  }
  return {
    sshClass: 'Severe',
    convergencePct,
    brtsPer3dms: 7,
    monitoringFrequency: 'Twice a week',
    minMonitoringMonths: 12,
    stationSpacingM: 5,
    recommendedSystem: 'SRH Stage III + YieldR + Reaming + LCN + FRS + SysDB (L = 0.5D)',
  };
}

// ============================================================================
// MAIN INPUT & RESULT TYPES
// ============================================================================

export interface ISystemInput {
  structureType: ISystemStructureType;
  soilMediumMode: boolean;
  openingDimensionDmm: number; // D (UndS max span/height in mm) or B (SurS berm width in mm)
  openingHeightHmm: number; // H (opening/slope/trench height in mm)
  stressRegime: ISystemStressRegime; // UndS: sigma_v >= sigma_h vs sigma_v < sigma_h
  specifiedIntactUcsMpa: number; // sigma_c (MPa) used in (I)-GC Eq 13

  // Armature Index (Ai) — Table 2
  adnId: string | null;
  adsId: string | null;
  adiId: string | null;
  adaId: string | null;
  addId: string | null;
  adfId: string | null;
  adpId: string | null;

  // Configuration Index (Ci) — Table 3
  cpcId: string | null;
  cscId: string | null;

  // Hydro Index (Hi) — Table 4
  hgcId: string | null;
  hgsId: string | null;

  // Properties Index (Pi) — Table 5
  pccId: string | null;
  pdcId: string | null;
  ppsId: string | null;
  ppmId: string | null;
  pbwId: string | null;

  // Strength Index (Si) — Table 6
  scsId: string | null;
  sseId: ISystemScaleOption['id'] | null;

  // Impact Factors — Tables 7 & 8
  dfiId: string | null;
  etiId: string | null;

  // Special Behaviors (auto-detected from cpc or user-toggled)
  specialBehaviors: {
    bp: boolean;
    td: boolean;
    vp: boolean;
  };

  // Optional Ancillary Utility Inputs (saved cleanly on the record)
  gcdTest?: { vwLitres: number; tiMinutes: number; pmMpa: number; liMeters: number };
  vidTool?: {
    c1: number;
    c2: number;
    distanceM: number;
    maxChargePerDelayKg: number;
    gcdPre: number;
    gcdPost: number;
    sumHalfCastM: number;
    sumContourHoleM: number;
  };
  seismicScaling?: {
    pgaG: number;
    scalingFactor: number;
    momentMagnitudeM: number;
  };
  convergenceMm?: number;
}

export interface ISystemGcResult {
  egGpa: number;
  nuG: number;
  sigmaCgMpa: number;
  sigmaTgMpa: number;
  cgKpa: number;
  phiGDeg: number;
  ratioCgToSigmaC: number;
  ratioTgToCg: number;
  ratioCohToCg: number;
}

export interface ISystemResult {
  isComplete: boolean;
  missingFields: string[];
  ai: number | null;
  ci: number | null;
  hi: number | null;
  pi: number | null;
  si: number | null;
  dfi: number | null;
  eti: number | null;
  adiAppliedZeroByContinuumRule: boolean;
  rawIValue: number | null;
  iValue: number | null; // Rounded integer 0..100
  iClassId: ISystemClassId | null;
  classHexad: ISystemClassHexad | null;
  activeSpecialClasses: ISystemSpecialClassHexad[];
  igc: ISystemGcResult | null;
  pullLengthMm: number | null;
  drillingLengthMm: number | null;
  boltLengthEq25Mm: number | null;
  boltSpacingEq26Mm: number | null;
  boltLengthTable21StdMm: number | null;
  boltLengthTable21LongMm: number | null;
  faceButtressLengthMm: number | null;
  probeHoleBhLengthMm: number | null;
  probeHoleEcLengthMm: number | null;
  radialDrainageLengthMm: number | null;
  diPercent: number | null;
  diClass: string | null;
  vidLabel: string | null;
  gcdResult: ISystemGcdCalculation | null;
  sshAssessment: ISystemSshAssessment | null;
  bhRatio: number;
}

export function createBlankISystemInput(defaults?: {
  structureType?: ISystemStructureType;
  openingDimensionDmm?: number;
  openingHeightHmm?: number;
}): ISystemInput {
  const dMm = defaults?.openingDimensionDmm && defaults.openingDimensionDmm > 0 ? defaults.openingDimensionDmm : 8000;
  const hMm = defaults?.openingHeightHmm && defaults.openingHeightHmm > 0 ? defaults.openingHeightHmm : 8000;
  return {
    structureType: defaults?.structureType || 'UndS',
    soilMediumMode: false,
    openingDimensionDmm: dMm,
    openingHeightHmm: hMm,
    stressRegime: 'SIGMA_V_GE_SIGMA_H',
    specifiedIntactUcsMpa: 10,
    adnId: null,
    adsId: null,
    adiId: null,
    adaId: null,
    addId: null,
    adfId: null,
    adpId: null,
    cpcId: null,
    cscId: null,
    hgcId: null,
    hgsId: null,
    pccId: null,
    pdcId: null,
    ppsId: null,
    ppmId: null,
    pbwId: null,
    scsId: null,
    sseId: matchSseIdFromBhRatio(dMm / Math.max(100, hMm)),
    dfiId: null,
    etiId: null,
    specialBehaviors: { bp: false, td: false, vp: false },
    gcdTest: { vwLitres: 25, tiMinutes: 5, pmMpa: 0.4, liMeters: 3.0 },
    vidTool: {
      c1: 1140,
      c2: -1.6,
      distanceM: 20,
      maxChargePerDelayKg: 4,
      gcdPre: 5,
      gcdPost: 5.5,
      sumHalfCastM: 42,
      sumContourHoleM: 50,
    },
    seismicScaling: { pgaG: 0.25, scalingFactor: 1.2, momentMagnitudeM: 6.5 },
    convergenceMm: 0,
  };
}

/**
 * Exact Appendix 7 worked verification case (USBRL-T05, JK, India, Fig 24a–24d)
 * Expected outputs in PDF pp 47-50:
 *   Ai = 2.77, Ci = 5.25, Hi = 6.50, Pi = 6.60, Si = 8.10
 *   DFi = 0.85, ETi = 0.99 -> (I) = 25% -> (I)-08
 *   sigma_c = 10 MPa -> Eg = 2.490 GPa, nu_g = 0.400, sigma_cg = 0.244 MPa,
 *   sigma_tg = -0.012 MPa, Cg = 1.706 KPa, phi_g = 28.750 deg
 */
export function createAppendix7UsbT05Preset(): ISystemInput {
  return {
    structureType: 'UndS',
    soilMediumMode: false,
    openingDimensionDmm: 8000,
    openingHeightHmm: 8000,
    stressRegime: 'SIGMA_V_GE_SIGMA_H',
    specifiedIntactUcsMpa: 10,
    adnId: 'adn_ge_25',
    adsId: 'ads_3',
    adiId: 'adi_31_60',
    adaId: 'ada_open',
    addId: 'add_semi_integrated',
    adfId: 'adf_low',
    adpId: 'adp_ge_09d',
    cpcId: 'cpc_sheared',
    cscId: 'csc_layered_100_10',
    hgcId: 'hgc_wet',
    hgsId: 'hgs_5',
    pccId: 'pcc_picked_easily',
    pdcId: 'pdc_never_thumbnail',
    ppsId: 'pps_sand',
    ppmId: 'ppm_subangular',
    pbwId: 'pbw_3000',
    scsId: 'scs_19_10',
    sseId: 'bh_120_080',
    dfiId: 'dfi_vh',
    etiId: 'eti_me_nonex',
    specialBehaviors: { bp: false, td: false, vp: false },
    gcdTest: { vwLitres: 28, tiMinutes: 1.0, pmMpa: 0.4, liMeters: 3.0 },
    vidTool: {
      c1: 1140,
      c2: -1.6,
      distanceM: 20,
      maxChargePerDelayKg: 2.5,
      gcdPre: 7.0,
      gcdPost: 7.5,
      sumHalfCastM: 45,
      sumContourHoleM: 50,
    },
    seismicScaling: { pgaG: 0.35, scalingFactor: 1.2, momentMagnitudeM: 6.8 },
    convergenceMm: 0,
  };
}

export function getISystemClassIdFromValue(iVal: number): ISystemClassId {
  const v = Math.max(0, Math.min(100, Math.round(iVal)));
  if (v >= 91) return '(I)-01';
  if (v >= 81) return '(I)-02';
  if (v >= 71) return '(I)-03';
  if (v >= 61) return '(I)-04';
  if (v >= 51) return '(I)-05';
  if (v >= 41) return '(I)-06';
  if (v >= 31) return '(I)-07';
  if (v >= 21) return '(I)-08';
  if (v >= 11) return '(I)-09';
  return '(I)-10';
}

/**
 * Equations 11–16: (I)-GC Ground Characterisation
 */
export function calculateIGcProperties(iVal: number, intactUcsMpa: number): ISystemGcResult {
  const I = Math.max(0, Math.min(100, iVal));
  const sigmaC = Math.max(0.01, Number(intactUcsMpa) || 10);

  const exp005 = Math.exp(0.05 * I);
  const egGpa = Math.max(0, exp005 - 1);
  const nuG = 0.5 - 0.004 * I;
  const sigmaCgMpa = 0.007 * sigmaC * exp005;
  const sigmaTgMpa = -sigmaCgMpa * Math.exp(0.04 * I - 4);
  // Eq 15 prints Cg in KPa in Section 5 & Fig 24c (where 0.002 * sigma_cg(MPa) * exp(0.05*I) equals MPa, i.e. * 1000 for KPa)
  const cgMpa = 0.002 * sigmaCgMpa * exp005;
  const cgKpa = cgMpa * 1000;
  const phiGDeg = 15 + 0.55 * I;

  return {
    egGpa: Number(egGpa.toFixed(3)),
    nuG: Number(nuG.toFixed(3)),
    sigmaCgMpa: Number(sigmaCgMpa.toFixed(3)),
    sigmaTgMpa: Number(sigmaTgMpa.toFixed(3)),
    cgKpa: Number(cgKpa.toFixed(3)),
    phiGDeg: Number(phiGDeg.toFixed(3)),
    ratioCgToSigmaC: Number((sigmaCgMpa / sigmaC).toFixed(4)),
    ratioTgToCg: Number((sigmaTgMpa / Math.max(1e-9, sigmaCgMpa)).toFixed(4)),
    ratioCohToCg: Number((cgMpa / Math.max(1e-9, sigmaCgMpa)).toFixed(4)),
  };
}

function findOptionValue(options: ISystemSelectOption[], id: string | null): number | null {
  if (!id) return null;
  const found = options.find((o) => o.id === id);
  return found ? found.value : null;
}

export function calculateISystem(input: ISystemInput): ISystemResult {
  const missingFields: string[] = [];
  const dMm = Math.max(500, Number(input.openingDimensionDmm) || 8000);
  const hMm = Math.max(500, Number(input.openingHeightHmm) || 8000);
  const bhRatio = Number((dMm / hMm).toFixed(2));

  // Soil shortcut: if soilMediumMode is enabled, Table 2 items default to "n/a or Granular"
  const effAdnId = input.soilMediumMode ? 'adn_na_granular' : input.adnId;
  const effAdsId = input.soilMediumMode ? 'ads_na_granular' : input.adsId;
  const effAdiId = input.soilMediumMode ? 'adi_na_granular' : input.adiId;
  const effAdaId = input.soilMediumMode ? 'ada_na_granular' : input.adaId;
  const effAddId = input.soilMediumMode ? 'add_na_granular' : input.addId;
  const effAdfId = input.soilMediumMode ? 'adf_na_granular' : input.adfId;
  const effAdpId = input.soilMediumMode ? 'adp_na_granular' : input.adpId;

  const adnVal = findOptionValue(ISYSTEM_ADN_OPTIONS, effAdnId);
  const adsVal = findOptionValue(ISYSTEM_ADS_OPTIONS, effAdsId);
  const adiSelectedVal = findOptionValue(ISYSTEM_ADI_OPTIONS, effAdiId);
  const adaVal = findOptionValue(ISYSTEM_ADA_OPTIONS, effAdaId);
  const addVal = findOptionValue(ISYSTEM_ADD_OPTIONS, effAddId);
  const adfVal = findOptionValue(ISYSTEM_ADF_OPTIONS, effAdfId);
  const adpVal = findOptionValue(ISYSTEM_ADP_OPTIONS, effAdpId);

  // Table 2 rule: adi only contributes if (adn >= 2.50 AND ads >= 4.00); otherwise adi = 0
  const adiCanApply = adnVal !== null && adsVal !== null && adnVal >= 2.5 && adsVal >= 4.0;
  const adiAppliedZeroByContinuumRule = adnVal !== null && adsVal !== null && !adiCanApply;
  const effAdiVal = adiCanApply ? (adiSelectedVal ?? 0) : 0;

  if (adnVal === null) missingFields.push('Ai: Discontinuity Number (a_dn)');
  if (adsVal === null) missingFields.push('Ai: Discontinuity Sets (a_ds)');
  if (adiCanApply && adiSelectedVal === null) missingFields.push('Ai: Discontinuity Inclination (a_di)');
  if (adaVal === null) missingFields.push('Ai: Discontinuity Aperture (a_da)');
  if (addVal === null) missingFields.push('Ai: Discontinuity Disintegration (a_dd)');
  if (adfVal === null) missingFields.push('Ai: Discontinuity Friction (a_df)');
  if (adpVal === null) missingFields.push('Ai: Discontinuity Persistency (a_dp)');

  const ai =
    adnVal !== null &&
    adsVal !== null &&
    (!adiCanApply || adiSelectedVal !== null) &&
    adaVal !== null &&
    addVal !== null &&
    adfVal !== null &&
    adpVal !== null
      ? Number(((adnVal + adsVal + effAdiVal) * adaVal * addVal * adfVal * adpVal).toFixed(2))
      : null;

  // Table 3: Ci = cpc * csc
  const cpcVal = findOptionValue(ISYSTEM_CPC_OPTIONS, input.cpcId);
  const cscVal = findOptionValue(ISYSTEM_CSC_OPTIONS, input.cscId);
  if (cpcVal === null) missingFields.push('Ci: Problematical Configuration (c_pc)');
  if (cscVal === null) missingFields.push('Ci: Structural Configuration (c_sc)');
  const ci = cpcVal !== null && cscVal !== null ? Number((cpcVal * cscVal).toFixed(2)) : null;

  // Table 4: Hi = hgc * hgs
  const hgcVal = findOptionValue(ISYSTEM_HGC_OPTIONS, input.hgcId);
  const hgsVal = findOptionValue(ISYSTEM_HGS_OPTIONS, input.hgsId);
  if (hgcVal === null) missingFields.push('Hi: Ground Conductivity / Wetness (h_gc)');
  if (hgsVal === null) missingFields.push('Hi: Ground Softness (h_gs)');
  const hi = hgcVal !== null && hgsVal !== null ? Number((hgcVal * hgsVal).toFixed(2)) : null;

  // Table 5: Pi = [pcc + pdc + (pps * ppm)] * pbw
  const pccVal = findOptionValue(ISYSTEM_PCC_OPTIONS, input.pccId);
  const pdcVal = findOptionValue(ISYSTEM_PDC_OPTIONS, input.pdcId);
  const ppsVal = findOptionValue(ISYSTEM_PPS_OPTIONS, input.ppsId);
  const ppmVal = findOptionValue(ISYSTEM_PPM_OPTIONS, input.ppmId);
  const pbwVal = findOptionValue(ISYSTEM_PBW_OPTIONS, input.pbwId);
  if (pccVal === null) missingFields.push('Pi: Cohesiveness Consistency (p_cc)');
  if (pdcVal === null) missingFields.push('Pi: Denseness Consistency (p_dc)');
  if (ppsVal === null) missingFields.push('Pi: Particle Size (p_ps)');
  if (ppmVal === null) missingFields.push('Pi: Particle Morphology (p_pm)');
  if (pbwVal === null) missingFields.push('Pi: Body Wave Velocity (p_bw)');
  const pi =
    pccVal !== null && pdcVal !== null && ppsVal !== null && ppmVal !== null && pbwVal !== null
      ? Number(((pccVal + pdcVal + ppsVal * ppmVal) * pbwVal).toFixed(2))
      : null;

  // Table 6: Si = scs * sse
  const scsOpt = ISYSTEM_SCS_OPTIONS.find((o) => o.id === input.scsId) || null;
  const sseVal = resolveSseFactor(input.sseId, input.structureType, input.stressRegime);
  if (!scsOpt) missingFields.push('Si: Compressive Strength UCS (s_cs)');
  if (sseVal === null) missingFields.push('Si: Scale Effect (s_se)');
  const si = scsOpt && sseVal !== null ? Number((scsOpt.value * sseVal).toFixed(2)) : null;

  // Table 7 & 8: DFi & ETi
  const dfiVal = findOptionValue(ISYSTEM_DFI_OPTIONS, input.dfiId);
  const etiOpt = ISYSTEM_ETI_OPTIONS.find((o) => o.id === input.etiId) || null;
  const etiVal = etiOpt ? etiOpt.value : null;
  if (dfiVal === null) missingFields.push('DFi: Dynamic Forces Impact');
  if (etiVal === null) missingFields.push('ETi: Excavation Technique Impact');

  const isComplete =
    ai !== null &&
    ci !== null &&
    hi !== null &&
    pi !== null &&
    si !== null &&
    dfiVal !== null &&
    etiVal !== null;

  const rawIValue = isComplete
    ? Math.max(0, Math.min(100, (ai + ci + hi + pi + si) * dfiVal * etiVal))
    : null;
  const iValue = rawIValue !== null ? Math.round(rawIValue) : null;
  const iClassId = iValue !== null ? getISystemClassIdFromValue(iValue) : null;

  const classTable = input.structureType === 'SurS' ? ISYSTEM_SURS_TABLE10 : ISYSTEM_UNDS_TABLE9;
  const classHexad = iClassId ? classTable[iClassId] : null;

  // Auto-detect Special Class triggers from c_pc or manual toggles
  const cpcOpt = ISYSTEM_CPC_OPTIONS.find((o) => o.id === input.cpcId);
  const bpActive = Boolean(input.specialBehaviors?.bp || cpcOpt?.specialFlag === 'BP');
  const tdActive = Boolean(input.specialBehaviors?.td || cpcOpt?.specialFlag === 'TD');
  const vpActive = Boolean(input.specialBehaviors?.vp || cpcOpt?.specialFlag === 'VP');

  const activeSpecialClasses = ISYSTEM_SPECIAL_CLASSES.filter((sp) => {
    if (sp.structureType !== input.structureType) return false;
    if (sp.specialId === '(I)-BP') return bpActive;
    if (sp.specialId === '(I)-TD') return tdActive;
    if (sp.specialId === '(I)-VP') return vpActive;
    return false;
  });

  const intactUcsMpa =
    input.specifiedIntactUcsMpa > 0
      ? input.specifiedIntactUcsMpa
      : scsOpt?.representativeUcsMpa ?? 10;
  const igc = iValue !== null ? calculateIGcProperties(iValue, intactUcsMpa) : null;

  // Appendix 3: PL = 0.5 * D * ((I)/100), DL = 1.1 * PL
  const pullLengthMm = iValue !== null ? Math.round(0.5 * dMm * (iValue / 100)) : null;
  const drillingLengthMm = pullLengthMm !== null ? Math.round(1.1 * pullLengthMm) : null;

  // Appendix 6: L = D * ((100 - (I))/100) for (I) <= 50; S = 0.3 * L; Table 21: 0.5D / 0.7D
  const boltLengthEq25Mm = iValue !== null && iValue <= 50 ? Math.round(dMm * ((100 - iValue) / 100)) : null;
  const boltSpacingEq26Mm = boltLengthEq25Mm !== null ? Math.round(0.3 * boltLengthEq25Mm) : null;
  const boltLengthTable21StdMm = Math.round(0.5 * dMm);
  const boltLengthTable21LongMm = Math.round(0.7 * dMm);

  const faceButtressLengthMm = dMm >= 6000 ? Math.round(0.25 * dMm) : null;
  const probeHoleBhLengthMm = Math.round(2 * dMm);
  const probeHoleEcLengthMm = Math.round(3 * dMm);
  const radialDrainageLengthMm = Math.round(dMm);

  const diPercent = etiVal !== null ? Number(((1 - etiVal) * 100).toFixed(1)) : null;

  const gcdResult = input.gcdTest ? calculateGcdTest(input.gcdTest) : null;
  const sshAssessment =
    typeof input.convergenceMm === 'number' && input.convergenceMm > 0
      ? evaluateSshConvergence(input.convergenceMm, dMm)
      : null;

  return {
    isComplete,
    missingFields,
    ai,
    ci,
    hi,
    pi,
    si,
    dfi: dfiVal,
    eti: etiVal,
    adiAppliedZeroByContinuumRule,
    rawIValue: rawIValue !== null ? Number(rawIValue.toFixed(2)) : null,
    iValue,
    iClassId,
    classHexad,
    activeSpecialClasses,
    igc,
    pullLengthMm,
    drillingLengthMm,
    boltLengthEq25Mm,
    boltSpacingEq26Mm,
    boltLengthTable21StdMm,
    boltLengthTable21LongMm,
    faceButtressLengthMm,
    probeHoleBhLengthMm,
    probeHoleEcLengthMm,
    radialDrainageLengthMm,
    diPercent,
    diClass: etiOpt?.diClass ?? null,
    vidLabel: etiOpt?.vidLabel ?? null,
    gcdResult,
    sshAssessment,
    bhRatio,
  };
}

// ============================================================================
// UNIFIED I-SYSTEM (2021) -> SUPPORT SYSTEM PRESCRIPTION MAPPER
// Strictly based on Tables 9–12, Special Classes (I)-BP/(I)-TD/(I)-VP,
// Eq 23 (Pull Length), Eq 25 (Systematic Bolt Length), Eq 26 (Spacing), & Table 21
// ============================================================================

export interface ISystemSupportPrescription {
  structureType: ISystemStructureType;
  iValue: number;
  iClassId: ISystemClassId;
  qualityLabel: string;
  colorHex: string;
  activeSpecialIds: Array<'(I)-BP' | '(I)-TD' | '(I)-VP'>;
  classHexad: ISystemClassHexad;
  activeSpecialHexads: ISystemSpecialClassHexad[];

  // Excavation & Advance
  pullLengthM: number;
  drillingLengthM: number;
  excavationMethodLabel: string;

  // Systematic & Spot Bolting / Nails / Anchors
  rockBoltsEnabled: boolean;
  spotBoltsEnabled: boolean;
  rockBoltScope: 'crown_only' | 'crown_and_wall';
  rockBoltType: string;
  rockBoltDiameterMm: number;
  rockBoltLengthM: number;
  rockBoltInPlaneSpacingM: number;
  rockBoltLongitudinalSpacingM: number;

  // Shotcrete
  shotcreteEnabled: boolean;
  shotcreteScope: 'crown_only' | 'crown_and_wall';
  shotcreteType: 'SFRS' | 'Plain';
  shotcreteCrownThicknessMm: number;
  shotcreteWallThicknessMm: number;

  // Wire Mesh / HEAM
  wireMeshEnabled: boolean;
  wireMeshScope: 'crown_only' | 'crown_and_wall';
  wireMeshType: string;

  // Ribs & Lattice Girders
  latticeGirderEnabled: boolean;
  latticeGirderSpec: string;
  latticeGirderSpacingM: number;
  ismbEnabled: boolean;
  ismbSpec: string;
  ismbSpacingM: number;

  // Pre-Support / Protection / Grouting
  protectionSupportEnabled: boolean;
  forepolingEnabled: boolean;
  forepolingType: string;
  forepolingDiameterMm: number;
  forepolingLengthM: number;
  forepolingSpacingCm: number;
  pipeRoofingEnabled: boolean;
  pipeRoofingSpec: string;
  pipeRoofingDiameterMm: number;
  pipeRoofingLengthM: number;
  pipeRoofingSpacingCm: number;
  groutingEnabled: boolean;
  groutingType: string;
  groutingHoleLengthM: number;
  groutingSpacingM: number;
  groutingPressureBar: number;

  // Surface Slope / Bench Stabilization (SurS)
  soilNailEnabled: boolean;
  soilNailType: string;
  soilNailLengthM: number;
  soilNailSpacingM: number;
  soilNailAngleDeg: number;
  soilNailGroutPressureBar: number;
  spikePlateType: string;
  weepHolesEnabled: boolean;
  weepHolesSpacingM: number;
  subHorizontalDrainsEnabled: boolean;
  subHorizontalDrainsLengthM: number;
  crestDrainDitchEnabled: boolean;
  slopeStabilizationSummary: string;

  // Human-readable & Technical Summaries
  supportCategoryTitle: string;
  ribsOrPreSupportSummary: string;
  wireMeshSummary: string;
  specialAlertsText: string;
  summaryLine: string;
}

const ISYSTEM_CLASS_REPRESENTATIVE_I: Record<ISystemClassId, number> = {
  '(I)-01': 95,
  '(I)-02': 85,
  '(I)-03': 75,
  '(I)-04': 65,
  '(I)-05': 55,
  '(I)-06': 45,
  '(I)-07': 35,
  '(I)-08': 25,
  '(I)-09': 15,
  '(I)-10': 8,
};

export function getISystemClassNumericRank(classId: ISystemClassId): number {
  return parseInt(classId.replace(/[^0-9]/g, ''), 10) || 5;
}

export function buildISystemSupportForClassId(params: {
  classId: ISystemClassId;
  structureType?: ISystemStructureType;
  openingDimensionDmm?: number;
  openingHeightHmm?: number;
  iValue?: number | null;
  special?: { bp?: boolean; td?: boolean; vp?: boolean };
  isVerticalShaft?: boolean;
}): ISystemSupportPrescription {
  const structureType: ISystemStructureType = params.structureType || 'UndS';
  const classId = params.classId;
  const rank = getISystemClassNumericRank(classId);
  const dMm = Math.max(2000, Number(params.openingDimensionDmm) || 8000);
  const hMm = Math.max(2000, Number(params.openingHeightHmm) || 8000);
  const dM = dMm / 1000;
  const hM = hMm / 1000;
  const iVal =
    params.iValue !== null && params.iValue !== undefined && Number.isFinite(params.iValue)
      ? Math.max(0, Math.min(100, Math.round(params.iValue)))
      : ISYSTEM_CLASS_REPRESENTATIVE_I[classId];

  const classTable = structureType === 'SurS' ? ISYSTEM_SURS_TABLE10 : ISYSTEM_UNDS_TABLE9;
  const classHexad = classTable[classId];

  const bpActive = Boolean(params.special?.bp && structureType === 'UndS');
  const tdActive = Boolean(params.special?.td && structureType === 'UndS');
  const vpActive = Boolean(params.special?.vp);

  const activeSpecialIds: Array<'(I)-BP' | '(I)-TD' | '(I)-VP'> = [];
  if (bpActive) activeSpecialIds.push('(I)-BP');
  if (tdActive) activeSpecialIds.push('(I)-TD');
  if (vpActive) activeSpecialIds.push('(I)-VP');

  const activeSpecialHexads = ISYSTEM_SPECIAL_CLASSES.filter(
    (sp) =>
      sp.structureType === structureType &&
      activeSpecialIds.includes(sp.specialId)
  );

  // Pull Length (Eq 23): PL = 0.5 * D * ((I)/100), DL = 1.1 * PL
  const rawPlM = Number(((0.5 * dM * iVal) / 100).toFixed(2));
  const pullLengthM = Number(Math.max(0.8, Math.min(4.8, rawPlM)).toFixed(2));
  const drillingLengthM = Number((1.1 * pullLengthM).toFixed(2));

  // Eq 25 (Systematic Bolt Length for (I) <= 50) & Table 21 (0.5D / 0.7D)
  const eq25LenM =
    iVal <= 50
      ? Number(Math.max(2.5, Math.min(9.0, (dM * (100 - iVal)) / 100)).toFixed(2))
      : Number(Math.max(2.0, Math.min(6.0, 0.5 * dM)).toFixed(2));

  let rockBoltLengthM = eq25LenM;
  if (rank === 5 && structureType === 'UndS') {
    // SysHB25 (0.7D) or SpotB32
    rockBoltLengthM = Number(Math.max(2.5, Math.min(6.0, 0.5 * dM)).toFixed(2));
  } else if (rank === 8 && structureType === 'UndS' && iVal <= 50) {
    // SysLB32: Table 21 Long Bolt 0.7D vs Eq 25
    rockBoltLengthM = Number(Math.max(eq25LenM, Math.min(8.5, 0.7 * dM)).toFixed(2));
  } else if (bpActive) {
    // SysDB25 / ConeB25: 0.5D (or Eq 25 if longer)
    rockBoltLengthM = Number(Math.max(0.5 * dM, eq25LenM * 0.8).toFixed(2));
  }

  // Eq 26: S = 0.3 * L (clamped to buildable tunnel/slope spacing when systematic)
  const eq26SpacingM = Number(Math.max(0.8, Math.min(2.5, 0.3 * rockBoltLengthM)).toFixed(2));
  const spotSpacingM = rank <= 3 ? 2.5 : rank === 4 ? 2.2 : 1.8;

  const isSystematicBolt =
    classHexad.anchorOrBoltMode === 'Systematic' ||
    rank >= 5 ||
    bpActive ||
    tdActive ||
    vpActive;
  const rockBoltsEnabled = isSystematicBolt;
  const spotBoltsEnabled = rank >= 2 || bpActive || tdActive || vpActive;

  const boltDiameterMm = bpActive ? 25 : classHexad.boltDiameterMm || (rank >= 5 ? 32 : 25);
  const boltSpacingM = isSystematicBolt ? eq26SpacingM : spotSpacingM;

  let rockBoltType = `SysB${boltDiameterMm} (Systematic Grouted Bolt)`;
  if (structureType === 'SurS') {
    if (rank >= 8 || vpActive) {
      rockBoltType = `SysN${boltDiameterMm} (I-System Systematic Soil/Rock Nail)`;
    } else if (rank >= 6) {
      rockBoltType = `SysA${boltDiameterMm} (I-System Systematic Slope Anchor)`;
    } else {
      rockBoltType = `SpotB${boltDiameterMm} / SpotA${boltDiameterMm} (Spot Anchor/Dowel)`;
    }
  } else {
    if (vpActive) {
      rockBoltType = `SysN32 (I-System Systematic Heavy Nail / SDA)`;
    } else if (tdActive) {
      rockBoltType = `SysDB25 / YieldB (I-System Yielding Ductile Bolt)`;
    } else if (bpActive) {
      rockBoltType = `SysDB25 / ConeB25 (I-System Ductile Cone Bolt)`;
    } else if (rank >= 9) {
      rockBoltType = `SysN32 (Systematic Rock/Soil Nail)`;
    } else if (rank === 8) {
      rockBoltType = `SysLB32 (Systematic Long Radial Bolt)`;
    } else if (rank === 5) {
      rockBoltType = `SysHB25 (Horn Bolt 30–45°) / SpotB32`;
    } else if (rank <= 4) {
      rockBoltType = rank === 2 ? `IndiB25 (Individual Bolt)` : `SpotB25 (Spot Bolt)`;
    }
  }

  const rockBoltScope: 'crown_only' | 'crown_and_wall' =
    params.isVerticalShaft || rank >= 5 || bpActive || tdActive || vpActive
      ? 'crown_and_wall'
      : 'crown_only';

  // Shotcrete thickness & type
  let shotcreteMm = classHexad.shotcreteThicknessMm;
  let shotcreteType: 'SFRS' | 'Plain' =
    rank >= 6 || bpActive || tdActive || vpActive || (structureType === 'SurS' && rank >= 5)
      ? 'SFRS'
      : 'Plain';
  if (bpActive) {
    shotcreteMm = Math.max(shotcreteMm, 150);
    shotcreteType = 'SFRS';
  }
  if (tdActive) {
    shotcreteMm = Math.max(shotcreteMm, 200);
    shotcreteType = 'SFRS';
  }
  if (vpActive) {
    shotcreteMm = Math.max(shotcreteMm, 300);
    shotcreteType = 'SFRS';
  }

  const shotcreteEnabled = shotcreteMm > 0;
  const shotcreteScope: 'crown_only' | 'crown_and_wall' =
    params.isVerticalShaft || rank >= 5 || bpActive || tdActive || vpActive
      ? 'crown_and_wall'
      : 'crown_only';

  // Wire Mesh / HEAM
  const wireMeshEnabled =
    structureType === 'SurS'
      ? rank >= 4 || vpActive
      : rank >= 6 || bpActive || tdActive || vpActive;
  const wireMeshScope: 'crown_only' | 'crown_and_wall' =
    params.isVerticalShaft || rank >= 5 || bpActive || tdActive || vpActive
      ? 'crown_and_wall'
      : 'crown_only';
  const wireMeshType = bpActive
    ? 'HEAM / CableL + WeldM (High Energy Absorption Mesh)'
    : structureType === 'SurS'
    ? rank >= 6
      ? 'WPM Waterproof Crest Membrane + HEAM / WeldM'
      : 'HEAM / WeldM Slope Wire Mesh'
    : 'WeldM (Welded Wire Mesh)';

  // Steel Ribs & Lattice Girders (UndS)
  let latticeGirderEnabled = false;
  let latticeGirderSpec = 'LG25.20.150 (150mm 3-Bar Lattice Girder)';
  let latticeGirderSpacingM = 1.0;

  let ismbEnabled = false;
  let ismbSpec = 'ISMB 150';
  let ismbSpacingM = 1.0;

  if (structureType === 'UndS') {
    if (rank === 7 && !tdActive && !vpActive) {
      latticeGirderEnabled = true;
      latticeGirderSpec = params.isVerticalShaft
        ? 'Circular LG25.20.150 Shaft Ring (Table 9)'
        : 'LG25.20.150.1000- (3-Bar Lattice Girder)';
      latticeGirderSpacingM = 1.0;
    } else if (rank === 8 && !tdActive && !vpActive) {
      latticeGirderEnabled = true;
      latticeGirderSpec = params.isVerticalShaft
        ? 'Circular LG32.25.180 Shaft Ring (Table 9)'
        : 'LG32.25.180.1000 (Heavy Lattice Girder)';
      latticeGirderSpacingM = 1.0;
      ismbEnabled = true;
      ismbSpec = params.isVerticalShaft
        ? 'RigidR 150UC23 Circular Shaft Curb Ring'
        : 'RigidR 150UC23 (Heavy Steel Rib)';
      ismbSpacingM = 1.0;
    } else if (rank === 9 || rank === 10 || tdActive || vpActive) {
      ismbEnabled = true;
      if (vpActive || rank === 10) {
        ismbSpec = params.isVerticalShaft
          ? 'RigidR 200UC46 Circular Shaft Curb Ring + RingC'
          : 'RigidR 200UC46 + RingC (Invert Closure)';
        ismbSpacingM = 0.5;
      } else if (tdActive) {
        ismbSpec = params.isVerticalShaft
          ? 'YieldR1000 Circular Yielding Ring + LSC'
          : 'YieldR1000 + RingC + LSC (Yielding Rib)';
        ismbSpacingM = 1.0;
      } else {
        // (I)-09
        ismbSpec = params.isVerticalShaft
          ? 'RigidR 150UC23 Circular Ring + RingC'
          : 'RigidR 150UC23 + RingC (Invert Closure)';
        ismbSpacingM = 0.75;
      }
    }
  }

  // Protection / Pre-Support (Forepoling, Pipe Roofing, Grouting)
  const forepolingEnabled =
    structureType === 'UndS' && (rank >= 7 || tdActive || vpActive);
  const forepolingDiameterMm = rank >= 8 || vpActive ? 76 : 32;
  const forepolingLengthM = Number(Math.max(3.0, Math.min(9.0, 0.7 * dM)).toFixed(1));
  const forepolingSpacingCm = rank >= 9 || vpActive ? 20 : rank === 8 ? 25 : 25;
  const forepolingType =
    rank === 7 && !tdActive && !vpActive
      ? 'CPS32 / FP32 Umbrella Spiling (Table 9)'
      : 'FP76 / FP32 Perforated SDA Forepoling (Table 9)';

  const pipeRoofingEnabled =
    structureType === 'UndS' && (rank >= 8 || vpActive);
  const pipeRoofingDiameterMm = 100;
  const pipeRoofingLengthM = Number(Math.max(6.0, Math.min(15.0, 0.85 * dM)).toFixed(1));
  const pipeRoofingSpacingCm = vpActive ? 15 : rank === 10 ? 20 : rank === 9 ? 25 : 30;
  const pipeRoofingSpec = `PR100.${pipeRoofingSpacingCm * 10} (Perforated Steel Pipe Ø100mm)`;

  const groutingEnabled =
    structureType === 'UndS'
      ? rank >= 9 || vpActive
      : rank === 7 || vpActive;
  const groutingType = vpActive
    ? 'PreI / JetG Pre-Injection + PostG/I Consolidation'
    : rank >= 10
    ? 'PreG/I + PostG/I Full-Face Consolidation'
    : structureType === 'SurS' && rank === 7
    ? 'PostG/I Slope Matrix Grouting'
    : 'PreG/I Pre-Excavation Consolidation Grouting';
  const groutingHoleLengthM = Number(Math.max(4.0, Math.min(12.0, dM)).toFixed(1));
  const groutingSpacingM = vpActive || rank >= 10 ? 1.0 : 1.5;
  const groutingPressureBar = vpActive ? 15 : 10;
  const protectionSupportEnabled =
    forepolingEnabled || pipeRoofingEnabled || groutingEnabled;

  // Surface Slope & Bench Stabilization (SurS)
  const soilNailEnabled = structureType === 'SurS' && (rank >= 4 || vpActive);
  const sursBoltLengthM = Number(
    Math.max(
      3.0,
      Math.min(12.0, rank >= 8 ? hM : iVal <= 50 ? eq25LenM : 0.5 * hM)
    ).toFixed(1)
  );
  const sursBoltSpacingM = Number(
    Math.max(1.0, Math.min(2.5, 0.3 * sursBoltLengthM)).toFixed(2)
  );
  const weepHolesEnabled =
    structureType === 'SurS' && (rank >= 8 || vpActive || shotcreteMm >= 50);
  const weepHolesSpacingM = rank >= 9 || vpActive ? 1.5 : 2.0;
  const subHorizontalDrainsEnabled =
    structureType === 'SurS' && (rank >= 4 || vpActive);
  const subHorizontalDrainsLengthM = Number(
    Math.max(4.5, Math.min(15.0, 1.5 * hM)).toFixed(1)
  );
  const crestDrainDitchEnabled = structureType === 'SurS' && (rank >= 5 || vpActive);
  const spikePlateType =
    rank >= 7 || vpActive ? 'P66 Heavy Anchor Plate' : 'P33 Diamond Spike Plate';

  const specialAlertsText = activeSpecialHexads
    .map((sp) => `${sp.specialId}: ${sp.ssCode}`)
    .join(' | ');

  const slopeStabilizationSummary = `${classId} ((I)=${iVal}%, ${classHexad.qualityLabel}): SS=${classHexad.ssCode}${
    activeSpecialIds.length > 0 ? ` | Special [${activeSpecialIds.join(', ')}]: ${specialAlertsText}` : ''
  } | Bolts/Anchors L=${sursBoltLengthM}m @ ${sursBoltSpacingM}×${sursBoltSpacingM}m | Shotcrete=${shotcreteMm}mm ${
    shotcreteEnabled ? shotcreteType : 'None'
  } | PT: ${classHexad.ptCode}`;

  const ribsParts: string[] = [];
  if (latticeGirderEnabled) ribsParts.push(`${latticeGirderSpec} @ ${latticeGirderSpacingM.toFixed(2)}m`);
  if (ismbEnabled) ribsParts.push(`${ismbSpec} @ ${ismbSpacingM.toFixed(2)}m`);
  if (pipeRoofingEnabled) ribsParts.push(`${pipeRoofingSpec} (L=${pipeRoofingLengthM}m)`);
  if (forepolingEnabled) ribsParts.push(`${forepolingType} (L=${forepolingLengthM}m)`);
  if (groutingEnabled) ribsParts.push(groutingType);
  const ribsOrPreSupportSummary =
    ribsParts.length > 0 ? ribsParts.join(' + ') : 'No steel ribs or pre-support required';

  const wireMeshSummary = wireMeshEnabled ? wireMeshType : 'None';

  const specialTag =
    activeSpecialIds.length > 0 ? ` [${activeSpecialIds.join('+')}]` : '';
  const supportCategoryTitle = `I-System ${classId}${specialTag} ((I)=${iVal}%) — ${classHexad.qualityLabel}`;

  const summaryLine = `${supportCategoryTitle} | SS=${classHexad.ssCode} | PL=${pullLengthM}m | Bolts ${
    rockBoltsEnabled
      ? `${rockBoltType} L=${rockBoltLengthM}m @ ${boltSpacingM}m`
      : spotBoltsEnabled
      ? `Spot/Indi Ø${boltDiameterMm}mm`
      : 'None'
  } | Shotcrete ${shotcreteEnabled ? `${shotcreteMm}mm ${shotcreteType}` : 'None'}${
    ribsParts.length > 0 ? ` | ${ribsParts.join(' + ')}` : ''
  }`;

  return {
    structureType,
    iValue: iVal,
    iClassId: classId,
    qualityLabel: classHexad.qualityLabel,
    colorHex: classHexad.colorHex,
    activeSpecialIds,
    classHexad,
    activeSpecialHexads,
    pullLengthM,
    drillingLengthM,
    excavationMethodLabel: classHexad.etCode,
    rockBoltsEnabled,
    spotBoltsEnabled,
    rockBoltScope,
    rockBoltType,
    rockBoltDiameterMm: boltDiameterMm,
    rockBoltLengthM,
    rockBoltInPlaneSpacingM: boltSpacingM,
    rockBoltLongitudinalSpacingM: boltSpacingM,
    shotcreteEnabled,
    shotcreteScope,
    shotcreteType,
    shotcreteCrownThicknessMm: shotcreteMm,
    shotcreteWallThicknessMm:
      structureType === 'UndS' && !params.isVerticalShaft && shotcreteMm >= 100 && rank <= 7
        ? Math.max(50, shotcreteMm - 25)
        : shotcreteMm,
    wireMeshEnabled,
    wireMeshScope,
    wireMeshType,
    latticeGirderEnabled,
    latticeGirderSpec,
    latticeGirderSpacingM,
    ismbEnabled,
    ismbSpec,
    ismbSpacingM,
    protectionSupportEnabled,
    forepolingEnabled,
    forepolingType,
    forepolingDiameterMm,
    forepolingLengthM,
    forepolingSpacingCm,
    pipeRoofingEnabled,
    pipeRoofingSpec,
    pipeRoofingDiameterMm,
    pipeRoofingLengthM,
    pipeRoofingSpacingCm,
    groutingEnabled,
    groutingType,
    groutingHoleLengthM,
    groutingSpacingM,
    groutingPressureBar,
    soilNailEnabled,
    soilNailType: rockBoltType,
    soilNailLengthM: sursBoltLengthM,
    soilNailSpacingM: sursBoltSpacingM,
    soilNailAngleDeg: rank >= 7 ? 20 : 15,
    soilNailGroutPressureBar: rank >= 7 ? 8 : 5,
    spikePlateType,
    weepHolesEnabled,
    weepHolesSpacingM,
    subHorizontalDrainsEnabled,
    subHorizontalDrainsLengthM,
    crestDrainDitchEnabled,
    slopeStabilizationSummary,
    supportCategoryTitle,
    ribsOrPreSupportSummary,
    wireMeshSummary,
    specialAlertsText,
    summaryLine,
  };
}

export function buildISystemSupportPrescription(
  input: ISystemInput,
  existingResult?: ISystemResult | null,
  options?: { isVerticalShaft?: boolean }
): ISystemSupportPrescription | null {
  const res = existingResult ?? calculateISystem(input);
  if (!res.isComplete || !res.iClassId || res.iValue === null) return null;

  return buildISystemSupportForClassId({
    classId: res.iClassId,
    structureType: input.structureType,
    openingDimensionDmm: input.openingDimensionDmm,
    openingHeightHmm: input.openingHeightHmm,
    iValue: res.iValue,
    special: {
      bp: res.activeSpecialClasses.some((s) => s.specialId === '(I)-BP'),
      td: res.activeSpecialClasses.some((s) => s.specialId === '(I)-TD'),
      vp: res.activeSpecialClasses.some((s) => s.specialId === '(I)-VP'),
    },
    isVerticalShaft: options?.isVerticalShaft,
  });
}

