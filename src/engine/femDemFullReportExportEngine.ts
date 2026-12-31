import type {
  CompleteFemDemAnalysisResult,
  DemKeyBlock2D,
  FemMeshElement2D,
} from './femDemAnalysisEngine';
import {
  exportCanvasesAsPdfDocument,
  FieldExcavationRound,
  renderSvgElementToHighResPngDataUrl,
} from './fieldMappingEngine';
import { triggerSafeBlobDownload } from './safeDownload';

export interface FemDemReportSvgCaptures {
  beforeSvg?: SVGSVGElement | null;
  afterSvg?: SVGSVGElement | null;
  grcSvg?: SVGSVGElement | null;
  contourLabel?: string;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmt(val: number | null | undefined, digits = 2, fallback = 'N/A'): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return fallback;
  return val.toFixed(digits);
}

function deltaStr(after: number, before: number, digits = 2, unit = ''): string {
  const diff = after - before;
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff.toFixed(digits)}${unit ? ` ${unit}` : ''}`;
}

function selectKeyFemElements(result: CompleteFemDemAnalysisResult): {
  tag: string;
  el: FemMeshElement2D;
}[] {
  const elems = result.meshElements || [];
  if (elems.length === 0) return [];

  const picked = new Map<string, { tag: string; el: FemMeshElement2D }>();
  const add = (tag: string, el: FemMeshElement2D | undefined) => {
    if (!el) return;
    if (!picked.has(el.id)) {
      picked.set(el.id, { tag, el });
    }
  };

  const near = [...elems].sort((a, b) => a.radiusNorm - b.radiusNorm).slice(0, Math.min(80, elems.length));
  const closestAngle = (targetDeg: number) =>
    [...near].sort((a, b) => {
      const da = Math.abs((((a.sectorAngleDeg - targetDeg) % 360) + 540) % 360 - 180);
      const db = Math.abs((((b.sectorAngleDeg - targetDeg) % 360) + 540) % 360 - 180);
      return da - db;
    })[0];

  add('Crown Arch', closestAngle(90));
  add('Right Shoulder', closestAngle(45));
  add('Right Wall', closestAngle(0));
  add('Right Haunch', closestAngle(315));
  add('Invert Floor', closestAngle(270));
  add('Left Haunch', closestAngle(225));
  add('Left Wall', closestAngle(180));
  add('Left Shoulder', closestAngle(135));

  [...elems].sort((a, b) => a.localFosBefore - b.localFosBefore).slice(0, 4).forEach((el, idx) => add(`Crit FoS(B) #${idx + 1}`, el));
  [...elems].sort((a, b) => a.localFosAfter - b.localFosAfter).slice(0, 4).forEach((el, idx) => add(`Crit FoS(A) #${idx + 1}`, el));
  [...elems].sort((a, b) => b.sigma1BeforeMpa - a.sigma1BeforeMpa).slice(0, 3).forEach((el, idx) => add(`Peak σ1 #${idx + 1}`, el));
  [...elems].sort((a, b) => b.displacementBeforeMm - a.displacementBeforeMm).slice(0, 3).forEach((el, idx) => add(`Peak u #${idx + 1}`, el));

  return Array.from(picked.values()).slice(0, 24);
}

function buildFallbackCrossSectionPng(
  result: CompleteFemDemAnalysisResult,
  stage: 'before' | 'after'
): string {
  const W = 760;
  const H = 460;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isAfter = stage === 'after';
  ctx.fillStyle = '#0b1322';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText(
    isAfter
      ? `STAGE B — AFTER SUPPORT (λ=${fmt(result.relaxationFactorLambda, 2)}, pi=${fmt(result.femAfter.internalSupportPressureMpa, 3)} MPa)`
      : 'STAGE A — BEFORE SUPPORT (UNREINFORCED, pi = 0.000 MPa)',
    18,
    28
  );

  const st = isAfter ? result.femAfter : result.femBefore;
  ctx.fillStyle = isAfter ? '#6ee7b7' : '#fcd34d';
  ctx.font = '12px monospace';
  ctx.fillText(
    `Crown=${fmt(st.crownDisplacementMm)}mm | Wall=${fmt(st.sidewallDisplacementMm)}mm (${fmt(st.tunnelConvergencePct)}%) | Invert=${fmt(st.invertHeaveMm)}mm | dp=${fmt(st.plasticZoneDepthMeters)}m | FoS=${fmt(st.continuumFactorOfSafety)}`,
    18,
    48
  );

  const elems = result.meshElements || [];
  const plotLeft = 18;
  const plotTop = 62;
  const plotW = W - 36;
  const plotH = H - 80;
  const dMeta = result.domainMeta;
  const srcW = dMeta?.plotW || 578;
  const srcH = dMeta?.svgH || 440;
  const scale = Math.min(plotW / srcW, plotH / srcH);
  const ox = plotLeft + (plotW - srcW * scale) / 2;
  const oy = plotTop + (plotH - srcH * scale) / 2;

  const maxD = Math.max(0.5, ...elems.map((e) => Math.max(e.displacementBeforeMm, e.displacementAfterMm)));
  const colorRamp = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    if (c < 0.25) return '#1d4ed8';
    if (c < 0.5) return '#0891b2';
    if (c < 0.75) return '#eab308';
    return '#dc2626';
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(plotLeft, plotTop, plotW, plotH);
  ctx.clip();

  elems.forEach((el) => {
    const pts = el.pointsSvg;
    if (!pts || pts.length < 3) return;
    const d = isAfter ? el.displacementAfterMm : el.displacementBeforeMm;
    ctx.beginPath();
    ctx.moveTo(ox + pts[0].x * scale, oy + pts[0].y * scale);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(ox + pts[i].x * scale, oy + pts[i].y * scale);
    }
    ctx.closePath();
    ctx.fillStyle = colorRamp(d / maxD);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
  });

  const pPoly = isAfter ? result.plasticZonePolygonAfterSvg : result.plasticZonePolygonBeforeSvg;
  if (pPoly && pPoly.length > 2) {
    ctx.beginPath();
    ctx.moveTo(ox + pPoly[0].x * scale, oy + pPoly[0].y * scale);
    pPoly.forEach((p) => ctx.lineTo(ox + p.x * scale, oy + p.y * scale));
    ctx.closePath();
    ctx.strokeStyle = '#fb7185';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const tPts = result.tunnelOutlineSvgPoints;
  if (tPts && tPts.length > 2) {
    ctx.beginPath();
    ctx.moveTo(ox + tPts[0].x * scale, oy + tPts[0].y * scale);
    tPts.forEach((p) => ctx.lineTo(ox + p.x * scale, oy + p.y * scale));
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (isAfter && result.supportBoltVectorsSvg.length > 0) {
    result.supportBoltVectorsSvg.forEach((v) => {
      ctx.beginPath();
      ctx.moveTo(ox + v.x1 * scale, oy + v.y1 * scale);
      ctx.lineTo(ox + v.x2 * scale, oy + v.y2 * scale);
      ctx.strokeStyle = v.isSpotBolt ? '#facc15' : '#34d399';
      ctx.lineWidth = v.isSpotBolt ? 2.4 : 1.7;
      ctx.stroke();
    });
  }

  result.demJointPlanes.forEach((j) => {
    ctx.beginPath();
    ctx.moveTo(ox + j.x1Svg * scale, oy + j.y1Svg * scale);
    ctx.lineTo(ox + j.x2Svg * scale, oy + j.y2Svg * scale);
    ctx.strokeStyle = j.color || '#f97316';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  });

  result.demKeyBlocks.forEach((b) => {
    if (!b.polygonSvg || b.polygonSvg.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(ox + b.polygonSvg[0].x * scale, oy + b.polygonSvg[0].y * scale);
    b.polygonSvg.forEach((p) => ctx.lineTo(ox + p.x * scale, oy + p.y * scale));
    ctx.closePath();
    const fos = isAfter ? b.fosAfter : b.fosBefore;
    ctx.fillStyle = fos >= 1.5 ? 'rgba(16,185,129,0.28)' : fos >= 1.1 ? 'rgba(245,158,11,0.34)' : 'rgba(244,63,94,0.38)';
    ctx.fill();
    ctx.strokeStyle = fos >= 1.5 ? '#34d399' : fos >= 1.1 ? '#fbbf24' : '#fb7185';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  ctx.restore();
  return canvas.toDataURL('image/png');
}

function buildFallbackGrcPng(result: CompleteFemDemAnalysisResult): string {
  const W = 720;
  const H = 300;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText('Ground Reaction Curve (GRC) & Support Reaction Line', 24, 24);

  const grcPts = result.grcCurve || [];
  const wallBefore = result.femBefore.sidewallDisplacementMm;
  const wallAfter = result.femAfter.sidewallDisplacementMm;
  const maxU = Math.max(5, wallBefore * 1.15, ...grcPts.map((pt) => pt.radialDisplacementMm * 1.08));
  const maxP = Math.max(0.5, result.inSituHydrostaticStressMpa);

  const padL = 62;
  const padR = 26;
  const padT = 40;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const gy = padT + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, gy);
    ctx.lineTo(padL + plotW, gy);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(fmt(maxP * (1 - i / 4), 2), padL - 6, gy + 3);
  }
  for (let i = 0; i <= 5; i++) {
    const gx = padL + (plotW * i) / 5;
    ctx.beginPath();
    ctx.moveTo(gx, padT);
    ctx.lineTo(gx, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(fmt((maxU * i) / 5, 1), gx, padT + plotH + 15);
  }

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + plotH);
  ctx.lineTo(padL + plotW, padT + plotH);
  ctx.stroke();

  if (grcPts.length > 0) {
    ctx.beginPath();
    grcPts.forEach((pt, idx) => {
      const x = padL + (pt.radialDisplacementMm / maxU) * plotW;
      const y = padT + plotH - (pt.supportPressureMpa / maxP) * plotH;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  if (result.supportBreakdown.isSupportConfirmedInstalled && result.femAfter.internalSupportPressureMpa > 0) {
    const u0 = wallBefore * (result.relaxationFactorLambda ?? 0.4);
    const sx0 = padL + (u0 / maxU) * plotW;
    const sy0 = padT + plotH;
    const eqX = padL + (wallAfter / maxU) * plotW;
    const eqY = padT + plotH - (result.femAfter.internalSupportPressureMpa / maxP) * plotH;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(eqX, eqY);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(eqX, eqY, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#34d399';
    ctx.fill();
  }

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Radial Wall Displacement u (mm)', padL + plotW / 2, H - 10);

  ctx.save();
  ctx.translate(16, padT + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('Support Pressure p_i (MPa)', 0, 0);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

async function resolveVisualPlates(
  result: CompleteFemDemAnalysisResult,
  captures?: FemDemReportSvgCaptures
): Promise<{ beforePng: string; afterPng: string; grcPng: string }> {
  const [capBefore, capAfter, capGrc] = await Promise.all([
    captures?.beforeSvg
      ? renderSvgElementToHighResPngDataUrl(captures.beforeSvg, 1600)
      : Promise.resolve(null),
    captures?.afterSvg
      ? renderSvgElementToHighResPngDataUrl(captures.afterSvg, 1600)
      : Promise.resolve(null),
    captures?.grcSvg
      ? renderSvgElementToHighResPngDataUrl(captures.grcSvg, 1200)
      : Promise.resolve(null),
  ]);

  return {
    beforePng: capBefore || buildFallbackCrossSectionPng(result, 'before'),
    afterPng: capAfter || buildFallbackCrossSectionPng(result, 'after'),
    grcPng: capGrc || buildFallbackGrcPng(result),
  };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function buildBoltForceSummaryText(result: CompleteFemDemAnalysisResult): string {
  const bolts = result.supportBoltVectorsSvg || [];
  if (bolts.length === 0) return 'No rock bolts configured / generated.';
  const patternCount = bolts.filter((b) => !b.isSpotBolt).length;
  const spotCount = bolts.filter((b) => b.isSpotBolt).length;
  const crownCount = bolts.filter((b) => b.zone === 'crown').length;
  const wallCount = bolts.filter((b) => b.zone === 'wall').length;
  const maxForce = Math.max(...bolts.map((b) => b.axialForceKn ?? 0), result.domainMeta?.maxBoltAxialForceKn ?? 0);
  const maxUtil = Math.max(...bolts.map((b) => b.utilizationPct ?? 0));
  return `${bolts.length} modeled bolts (${patternCount} pattern, ${spotCount} spot; ${crownCount} crown, ${wallCount} wall) | Peak Axial Force: ${fmt(maxForce, 1)} kN | Peak Util: ${fmt(maxUtil, 1)}%`;
}

function formatBlockSupportBreakdown(b: DemKeyBlock2D): string {
  const parts: string[] = [];
  if ((b.boltSupportKn ?? 0) > 0) parts.push(`Bolts:${fmt(b.boltSupportKn, 0)}`);
  if ((b.shotcreteSupportKn ?? 0) > 0) parts.push(`Shot:${fmt(b.shotcreteSupportKn, 0)}`);
  if ((b.wireMeshSupportKn ?? 0) > 0) parts.push(`Mesh:${fmt(b.wireMeshSupportKn, 0)}`);
  if ((b.ribSupportKn ?? 0) > 0) parts.push(`Ribs:${fmt(b.ribSupportKn, 0)}`);
  if ((b.forepolingSupportKn ?? 0) > 0) parts.push(`Fore:${fmt(b.forepolingSupportKn, 0)}`);
  return parts.length > 0 ? `${parts.join(' + ')} kN` : `Total ${fmt(b.supportForceAddedKn, 0)} kN`;
}

export async function exportCompleteFemDemWordReport(
  result: CompleteFemDemAnalysisResult,
  round: FieldExcavationRound,
  captures?: FemDemReportSvgCaptures
): Promise<void> {
  const plates = await resolveVisualPlates(result, captures);
  const dateStr = round.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10);
  const diag = result.detailedEngineeringReport;
  const basis = result.loggedReferenceBasis;
  const pre = result.prerequisites;
  const sup = result.supportBreakdown;
  const dm = result.domainMeta;
  const keyElems = selectKeyFemElements(result);

  const countPass = diag.verificationChecks.filter((v) => v.status === 'PASS').length;
  const countWarn = diag.verificationChecks.filter((v) => v.status === 'WARN').length;
  const countFail = diag.verificationChecks.filter((v) => v.status === 'FAIL').length;

  const lithoSharesRows =
    basis.lithologyShares.length > 0
      ? basis.lithologyShares
          .map(
            (s) => `
      <tr>
        <td><strong>${escapeHtml(s.rockName)}</strong></td>
        <td>${escapeHtml(s.rockFamily)}${s.isFaultOrShearZone ? ' [FAULT/SHEAR]' : ''}</td>
        <td class="num"><strong>${fmt(s.weightPct, 1)}%</strong></td>
        <td class="num">${fmt(s.ucsMpa, 1)} MPa</td>
        <td class="num">${fmt(s.eiGpa, 2)} GPa</td>
        <td class="num">${fmt(s.mi, 1)}</td>
        <td class="num">${fmt(s.unitWeightKnM3, 1)} kN/m³</td>
        <td class="num">${fmt(s.basicFrictionDeg, 1)}° / JRC ${fmt(s.defaultJrc, 1)}</td>
      </tr>`
          )
          .join('')
      : `<tr><td colspan="8" style="text-align:center;color:#64748b;">No closed lithology polygons logged — default rock baseline used.</td></tr>`;

  const prereqRows = [
    ['Classification (Q / RMR / GSI)', pre.hasClassification, `RMR=${pre.hasRmr ? 'Yes' : 'No'}, Q=${pre.hasQ ? 'Yes' : 'No'}, GSI=${pre.hasGsi ? 'Yes' : 'No'}`],
    ['Rock Strength / Lithology', pre.hasRockStrengthOrLithology, `Mapped Lithology=${pre.hasMappedLithology ? 'Yes' : 'No'}, Weathering & Strength=${pre.hasWeatheringAndStrength ? 'Yes' : 'No'}`],
    ['Overburden Depth', pre.hasOverburden, `σv = ${fmt(result.inSituVerticalStressMpa, 3)} MPa`],
    ['Discontinuities for DEM', pre.hasDiscontinuitiesForDem, `${basis.activeDiscontinuitySetsCount} sets, ${basis.mappedJointTracesCount} traces, ${basis.mappedFaultOrShearCount} faults/shears`],
    ['Before-Support Solver Gate', pre.isBeforeAnalysisReady, pre.missingBeforeRequirements.join('; ') || 'All prerequisites met'],
    ['After-Support Solver Gate', pre.isAfterAnalysisReady, pre.missingAfterRequirements.join('; ') || (sup.isSupportConfirmedInstalled ? 'Support installed & ready' : 'No support configured')],
  ]
    .map(
      ([label, ok, detail]) => `
      <tr>
        <td><strong>${escapeHtml(label)}</strong></td>
        <td style="text-align:center;font-weight:bold;color:${ok ? '#047857' : '#be123c'};">${ok ? 'READY / YES' : 'PENDING / NO'}</td>
        <td>${escapeHtml(detail)}</td>
      </tr>`
    )
    .join('');

  const inputStepsHtml = diag.inputDerivationSteps
    .map(
      (s) => `
      <tr>
        <td><strong>${s.stepNumber}. ${escapeHtml(s.title)}</strong></td>
        <td>${escapeHtml(s.loggedBasis)}</td>
        <td class="mono"><div><strong>Formula:</strong> ${escapeHtml(s.formula)}</div><div style="color:#334155;"><strong>Subst:</strong> ${escapeHtml(s.substitutedCalc)}</div></td>
        <td class="mono"><strong>${escapeHtml(s.outputSummary)}</strong></td>
      </tr>`
    )
    .join('');

  const paramRowsHtml = result.parameters
    .map(
      (p) => `
      <tr>
        <td><strong>${escapeHtml(p.label)}</strong> (${escapeHtml(p.symbol)})<br/><span style="color:#64748b;font-size:6.5pt;">${escapeHtml(p.category)}</span></td>
        <td class="mono num"><strong>${escapeHtml(p.value)} ${escapeHtml(p.unit)}</strong><br/><span style="color:#64748b;font-size:6.5pt;">Ref: ${escapeHtml(p.defaultReferenceValue)}</span></td>
        <td class="mono">${escapeHtml(p.applicableRange)}</td>
        <td style="font-weight:bold;color:${
          p.provenance === 'REFERENCE_ESTIMATED'
            ? '#b45309'
            : p.provenance === 'MISSING_INPUT'
            ? '#be123c'
            : p.provenance === 'ENGINEER_OVERRIDE'
            ? '#6d28d9'
            : '#047857'
        };">${escapeHtml(p.provenanceBadge)}</td>
        <td style="font-size:6.7pt;"><strong>Source:</strong> ${escapeHtml(p.referenceSource)}${
          p.correlationFormula ? `<br/><strong>Formula:</strong> ${escapeHtml(p.correlationFormula)}` : ''
        }<br/><strong>Limits:</strong> ${escapeHtml(p.applicabilityAndLimitation)}${
          p.importanceIfMissing ? `<br/><strong>If Missing:</strong> ${escapeHtml(p.importanceIfMissing)}` : ''
        }</td>
      </tr>`
    )
    .join('');

  const modelStepsHtml = diag.numericalModelingSteps
    .map(
      (m) => `
      <tr>
        <td><strong>${escapeHtml(m.stageName)}</strong></td>
        <td><strong>${escapeHtml(m.solverMethod)}</strong><br/><span style="color:#475569;">${escapeHtml(m.liveConfiguration)}</span></td>
        <td>${escapeHtml(m.mathematicalLaw)}</td>
        <td class="mono"><strong>${escapeHtml(m.computedOutcome)}</strong></td>
      </tr>`
    )
    .join('');

  const comparisonRows = [
    ['Internal Support Pressure (p_i)', 'MPa', '0.000', fmt(result.femAfter.internalSupportPressureMpa, 3), deltaStr(result.femAfter.internalSupportPressureMpa, 0, 3, 'MPa')],
    ['Plastic Yield Zone Radius (R_p) / Depth (d_p)', 'm', `R_p=${fmt(result.femBefore.plasticZoneRadiusMeters)} | d_p=${fmt(result.femBefore.plasticZoneDepthMeters)}`, `R_p=${fmt(result.femAfter.plasticZoneRadiusMeters)} | d_p=${fmt(result.femAfter.plasticZoneDepthMeters)}`, deltaStr(result.femAfter.plasticZoneDepthMeters, result.femBefore.plasticZoneDepthMeters, 2, 'm depth')],
    ['Crown Displacement (u_crown)', 'mm', fmt(result.femBefore.crownDisplacementMm), fmt(result.femAfter.crownDisplacementMm), deltaStr(result.femAfter.crownDisplacementMm, result.femBefore.crownDisplacementMm, 2, 'mm')],
    ['Sidewall Displacement (u_wall) & Convergence', 'mm (%)', `${fmt(result.femBefore.sidewallDisplacementMm)} (${fmt(result.femBefore.tunnelConvergencePct)}%)`, `${fmt(result.femAfter.sidewallDisplacementMm)} (${fmt(result.femAfter.tunnelConvergencePct)}%)`, deltaStr(result.femAfter.sidewallDisplacementMm, result.femBefore.sidewallDisplacementMm, 2, 'mm')],
    ['Invert Heave (u_invert)', 'mm', fmt(result.femBefore.invertHeaveMm), fmt(result.femAfter.invertHeaveMm), deltaStr(result.femAfter.invertHeaveMm, result.femBefore.invertHeaveMm, 2, 'mm')],
    ['Peak Total Displacement (u_max)', 'mm', fmt(result.femBefore.maxDisplacementMm), fmt(result.femAfter.maxDisplacementMm), deltaStr(result.femAfter.maxDisplacementMm, result.femBefore.maxDisplacementMm, 2, 'mm')],
    ['Max Tangential Stress (σ_θ,max)', 'MPa', fmt(result.femBefore.maxTangentialStressMpa), fmt(result.femAfter.maxTangentialStressMpa), deltaStr(result.femAfter.maxTangentialStressMpa, result.femBefore.maxTangentialStressMpa, 2, 'MPa')],
    ['Max Shear Strain (γ_max)', '%', fmt(result.femBefore.maxShearStrainPct, 3), fmt(result.femAfter.maxShearStrainPct, 3), deltaStr(result.femAfter.maxShearStrainPct, result.femBefore.maxShearStrainPct, 3, '%')],
    ['Yielded CST Elements', '%', `${fmt(result.femBefore.yieldedElementsPct, 1)}%`, `${fmt(result.femAfter.yieldedElementsPct, 1)}%`, deltaStr(result.femAfter.yieldedElementsPct, result.femBefore.yieldedElementsPct, 1, '%')],
    ['FEM Continuum Factor of Safety (FoS_FEM)', 'ratio', `${fmt(result.femBefore.continuumFactorOfSafety)} (${result.femBefore.stabilityStatus})`, `${fmt(result.femAfter.continuumFactorOfSafety)} (${result.femAfter.stabilityStatus})`, deltaStr(result.femAfter.continuumFactorOfSafety, result.femBefore.continuumFactorOfSafety, 2)],
    ['DEM Min Key-Block FoS (FoS_DEM)', 'ratio', result.demKeyBlocks.length > 0 ? fmt(result.minBlockFosBefore) : 'N/A', result.demKeyBlocks.length > 0 ? fmt(result.minBlockFosAfter) : 'N/A', result.demKeyBlocks.length > 0 ? deltaStr(result.minBlockFosAfter, result.minBlockFosBefore, 2) : 'No DEM wedges'],
    ['DEM Max Joint Opening / Max Slip', 'mm', `${fmt(result.maxJointOpeningBeforeMm)} / ${fmt(result.maxJointSlipBeforeMm)}`, `${fmt(result.maxJointOpeningAfterMm)} / ${fmt(result.maxJointSlipAfterMm)}`, `Δopen ${deltaStr(result.maxJointOpeningAfterMm, result.maxJointOpeningBeforeMm, 2)}`],
  ]
    .map(
      ([metric, unit, bef, aft, net]) => `
      <tr>
        <td><strong>${escapeHtml(metric)}</strong></td>
        <td style="text-align:center;">${escapeHtml(unit)}</td>
        <td class="mono">${escapeHtml(bef)}</td>
        <td class="mono"><strong>${escapeHtml(aft)}</strong></td>
        <td class="mono">${escapeHtml(net)}</td>
      </tr>`
    )
    .join('');

  const synthesisHtml = result.combinedInteraction.engineeringSynthesis
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join('');

  const supportRelHtml = diag.supportRelations
    .map(
      (sr) => `
      <tr>
        <td><strong>${escapeHtml(sr.name)}</strong><br/><span style="font-weight:bold;color:${sr.active ? '#047857' : '#64748b'};">[${sr.active ? 'ACTIVE' : 'OFF'}]</span></td>
        <td>${escapeHtml(sr.specSummary)}</td>
        <td class="mono">p = ${escapeHtml(sr.pressureLabel)}<br/>k = ${escapeHtml(sr.stiffnessLabel)}<br/>DEM = ${escapeHtml(sr.demContributionLabel)}</td>
        <td style="font-size:6.8pt;"><strong>Formula:</strong> ${escapeHtml(sr.calculationFormula)}<br/><strong>FEM Coupling:</strong> ${escapeHtml(sr.femMechanism)}<br/><strong>DEM Coupling:</strong> ${escapeHtml(sr.demMechanism)}</td>
      </tr>`
    )
    .join('');

  const critReasonsHtml = diag.criticalityDiagnosis.reasons
    .map(
      (r) => `
      <tr>
        <td style="font-weight:bold;color:${
          r.severity === 'CRITICAL' ? '#be123c' : r.severity === 'MODERATE' ? '#b45309' : '#047857'
        };">${escapeHtml(r.severity)}</td>
        <td><strong>${escapeHtml(r.title)}</strong><br/><span style="color:#64748b;font-size:6.5pt;">${escapeHtml(r.code)}</span></td>
        <td class="mono">${escapeHtml(r.calculatedFormula)}</td>
        <td>${escapeHtml(r.explanation)}</td>
      </tr>`
    )
    .join('');

  const recPlanHtml = diag.recommendedSupport
    ? `
      <div style="background:#ecfdf5;border:1pt solid #059669;padding:5pt 7pt;margin-bottom:6pt;">
        <p style="margin:0 0 2pt 0;"><strong>Solver-Verified Recommended Support Plan (Target FoS ≥ ${fmt(diag.recommendedSupport.targetFos)}):</strong> ${escapeHtml(diag.recommendedSupport.summaryLabel)}</p>
        <p class="mono" style="margin:0 0 2pt 0;">
          Predicted FoS_FEM = <strong>${fmt(diag.recommendedSupport.verifiedFemFos)}</strong> |
          ${diag.recommendedSupport.verifiedDemFos !== null ? `FoS_DEM = <strong>${fmt(diag.recommendedSupport.verifiedDemFos)}</strong> | ` : ''}
          u_crown = ${fmt(diag.recommendedSupport.verifiedCrownDispMm)} mm |
          u_max = ${fmt(diag.recommendedSupport.verifiedMaxDispMm)} mm |
          d_p = ${fmt(diag.recommendedSupport.verifiedPlasticDepthM)} m |
          p_eq = ${fmt(diag.recommendedSupport.verifiedTotalPressureMpa, 3)} MPa |
          k_sup = ${fmt(diag.recommendedSupport.verifiedStiffnessMpaPerM, 1)} MPa/m |
          Target Met: <strong>${diag.recommendedSupport.achievesTargetFos ? 'YES' : 'NO'}</strong>
        </p>
        <p style="margin:0;font-size:7pt;color:#065f46;">${escapeHtml(diag.recommendedSupport.verificationNote)}</p>
      </div>
      <table>
        <colgroup><col style="width:19%;" /><col style="width:23%;" /><col style="width:27%;" /><col style="width:31%;" /></colgroup>
        <thead><tr><th>Support Element</th><th>Current Spec</th><th>Recommended Upgrade</th><th>Engineering Justification</th></tr></thead>
        <tbody>
          ${diag.recommendedSupport.changesList
            .map(
              (c) => `
            <tr>
              <td><strong>${escapeHtml(c.element)}</strong></td>
              <td class="mono">${escapeHtml(c.currentSpec)}</td>
              <td class="mono" style="font-weight:bold;color:#047857;">${escapeHtml(c.recommendedSpec)}</td>
              <td>${escapeHtml(c.engineeringReason)}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`
    : `<p style="color:#047857;font-weight:bold;margin:4pt 0;">Current installed support meets the target FoS ≥ ${fmt(diag.criticalityDiagnosis.targetFos)} — no additional upgrade required.</p>`;

  const verifyRowsHtml = diag.verificationChecks
    .map(
      (v) => `
      <tr>
        <td><strong>${escapeHtml(v.criterion)}</strong></td>
        <td style="text-align:center;font-weight:bold;color:${
          v.status === 'PASS' ? '#047857' : v.status === 'WARN' ? '#b45309' : '#be123c'
        };">${escapeHtml(v.status)}</td>
        <td class="mono">${escapeHtml(v.measuredValue)}</td>
        <td><strong>Target:</strong> ${escapeHtml(v.targetCriterion)}<br/><span style="color:#475569;">${escapeHtml(v.verificationMethod)}</span></td>
      </tr>`
    )
    .join('');

  const blockRowsHtml =
    result.demKeyBlocks.length > 0
      ? result.demKeyBlocks
          .map(
            (b) => `
      <tr>
        <td><strong>${escapeHtml(b.label)}</strong><br/><span style="color:#475569;">${escapeHtml(b.locationZone)}</span></td>
        <td>${escapeHtml(b.controllingSets.join(' × '))}<br/><span style="color:#475569;">${escapeHtml(b.failureMode)}</span></td>
        <td class="mono">Apex ${fmt(b.apexDepthMeters)}m | W=${fmt(b.perimeterWidthMeters)}m<br/>A=${fmt(b.areaM2)}m² | Wt=${fmt(b.weightKnPerM, 0)} kN/m</td>
        <td class="mono">Drv=${fmt(b.drivingForceKn, 0)} | Res(B)=${fmt(b.resistingForceBeforeKn, 0)}<br/>Res(A)=${fmt(b.resistingForceAfterKn, 0)} kN</td>
        <td class="mono">${escapeHtml(formatBlockSupportBreakdown(b))}<br/>Bolts: ${b.boltsIntersectingCount} | Anchor: ${b.anchorageBeyondPlasticZone ? 'OK' : 'SHORT'}</td>
        <td class="mono">u: ${fmt(b.dispBeforeMm)} → ${fmt(b.dispAfterMm)} mm</td>
        <td class="mono" style="font-weight:bold;color:${b.fosBefore < 1.1 ? '#be123c' : b.fosBefore < 1.5 ? '#b45309' : '#047857'};">${fmt(b.fosBefore)}<br/>${escapeHtml(b.statusBefore)}</td>
        <td class="mono" style="font-weight:bold;color:${b.fosAfter < 1.1 ? '#be123c' : b.fosAfter < 1.5 ? '#b45309' : '#047857'};">${fmt(b.fosAfter)}<br/>${escapeHtml(b.statusAfter)}</td>
      </tr>`
          )
          .join('')
      : `<tr><td colspan="8" style="text-align:center;color:#64748b;">No multi-set discrete key-block wedges formed.</td></tr>`;

  const jointRowsHtml =
    result.demJointPlanes.length > 0
      ? result.demJointPlanes
          .map(
            (j) => `
      <tr>
        <td><strong>${escapeHtml(j.label)}</strong><br/><span style="color:#475569;">${escapeHtml(j.panel)}</span></td>
        <td class="mono">${fmt(j.dipAmountDeg, 0)}° / ${fmt(j.dipDirectionDeg, 0)}°</td>
        <td class="mono">L=${fmt(j.lengthMeters)}m | a=${fmt(j.apertureMm, 1)}mm</td>
        <td class="mono">${fmt(j.jrc, 1)} / ${fmt(j.jcsMpa, 0)} MPa</td>
        <td class="mono">φ=${fmt(j.frictionDeg, 1)}° | c=${fmt(j.cohesionKpa, 0)} kPa</td>
        <td class="mono">Kn=${fmt(j.knGpaM, 1)} | Ks=${fmt(j.ksGpaM, 1)}</td>
        <td class="mono">σn=${fmt(j.normalStressMpa, 2)} | τ=${fmt(j.shearStressMpa, 2)} MPa</td>
        <td class="mono">τf: ${fmt(j.shearStrengthBeforeMpa, 2)} → ${fmt(j.shearStrengthAfterMpa, 2)}</td>
        <td class="mono">Δa: ${fmt(j.apertureChangeBeforeMm)}→${fmt(j.apertureChangeAfterMm)}<br/>s: ${fmt(j.shearSlipBeforeMm)}→${fmt(j.shearSlipAfterMm)}</td>
        <td class="mono" style="font-weight:bold;">${fmt(j.jointFosBefore)} → ${fmt(j.jointFosAfter)}</td>
      </tr>`
          )
          .join('')
      : `<tr><td colspan="10" style="text-align:center;color:#64748b;">No discrete joint planes mapped or synthesized.</td></tr>`;

  const elemRowsHtml =
    keyElems.length > 0
      ? keyElems
          .map(
            ({ tag, el }) => `
      <tr>
        <td><strong>${escapeHtml(tag)}</strong> (${escapeHtml(el.id)})</td>
        <td>${escapeHtml(el.lithologyName)}</td>
        <td class="mono">${fmt(el.radiusNorm, 2)} / ${fmt(el.sectorAngleDeg, 0)}°</td>
        <td class="mono">σ1:${fmt(el.sigma1BeforeMpa)}→${fmt(el.sigma1AfterMpa)}<br/>σ3:${fmt(el.sigma3BeforeMpa)}→${fmt(el.sigma3AfterMpa)}</td>
        <td class="mono">σθ:${fmt(el.sigmaThetaBeforeMpa)}→${fmt(el.sigmaThetaAfterMpa)}<br/>σr:${fmt(el.sigmaRadialBeforeMpa)}→${fmt(el.sigmaRadialAfterMpa)}</td>
        <td class="mono">τmax:${fmt(el.tauMaxBeforeMpa)}→${fmt(el.tauMaxAfterMpa)}</td>
        <td class="mono">u:${fmt(el.displacementBeforeMm)}→${fmt(el.displacementAfterMm)} mm<br/>ε:${fmt(el.strainBeforePct, 3)}→${fmt(el.strainAfterPct, 3)}%</td>
        <td class="mono" style="font-weight:bold;color:${el.localFosAfter < 1.1 ? '#be123c' : el.localFosAfter < 1.5 ? '#b45309' : '#047857'};">${fmt(el.localFosBefore)}${el.isYieldedBefore ? '*' : ''} → ${fmt(el.localFosAfter)}${el.isYieldedAfter ? '*' : ''}</td>
      </tr>`
          )
          .join('')
      : `<tr><td colspan="8" style="text-align:center;color:#64748b;">No FEM mesh elements available.</td></tr>`;

  const grcRowsHtml = (result.grcCurve || [])
    .map(
      (pt, i) => `
      <tr>
        <td class="mono" style="text-align:center;">${i + 1}</td>
        <td class="mono num">${fmt(pt.supportPressureMpa, 3)}</td>
        <td class="mono num">${fmt(pt.radialDisplacementMm, 2)}</td>
        <td class="mono num">${fmt(pt.plasticRadiusMeters, 2)}</td>
        <td class="mono num">${fmt(Math.max(0, pt.plasticRadiusMeters - result.equivalentRadiusM), 2)}</td>
      </tr>`
    )
    .join('');

  const methRowsHtml = result.methodologyAndLimitations
    .map(
      (m) => `
      <tr>
        <td><strong>${escapeHtml(m.title)}</strong></td>
        <td class="mono">${escapeHtml(m.formulaSummary)}</td>
        <td>${escapeHtml(m.referenceCitation)}</td>
        <td>${escapeHtml(m.limitationNote)}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>ESWA Complete A–Z FEM &amp; DEM Analysis Report — ${escapeHtml(result.chainageLabel)}</title>
  <style>
    @page Section1 { size: 297mm 210mm; mso-page-orientation: landscape; margin: 9mm 9mm 9mm 9mm; }
    div.Section1 { page: Section1; width: 100%; }
    body { font-family: Calibri, Arial, sans-serif; font-size: 7.5pt; color: #0f172a; margin: 0; padding: 0; background: #ffffff; }
    h1 { font-size: 13pt; text-transform: uppercase; margin: 0 0 2pt 0; color: #0f172a; }
    h2 { font-size: 9pt; text-transform: uppercase; background: #e2e8f0; padding: 3pt 6pt; border-left: 3pt solid #0284c7; margin: 9pt 0 4pt 0; page-break-after: avoid; color: #0f172a; }
    h3 { font-size: 8pt; text-transform: uppercase; margin: 6pt 0 3pt 0; color: #0369a1; page-break-after: avoid; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 6pt; font-size: 6.9pt; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th { background: #cbd5e1; border: 0.6pt solid #1e293b; padding: 2.5pt 3.5pt; text-align: left; font-weight: bold; vertical-align: middle; word-wrap: break-word; overflow-wrap: break-word; }
    td { border: 0.6pt solid #334155; padding: 2pt 3.5pt; vertical-align: top; word-wrap: break-word; overflow-wrap: break-word; }
    .mono { font-family: Consolas, "Courier New", monospace; font-size: 6.7pt; }
    .num { text-align: right; }
    .page-break { page-break-before: always; clear: both; }
    ul { margin: 2pt 0 6pt 14pt; padding: 0; }
    li { margin-bottom: 1.5pt; }
  </style>
</head>
<body>
<div class="Section1">
  <h1>ESWA GEOLOGICAL MAPPER — COMPLETE A–Z FEM &amp; DEM GEOTECHNICAL ANALYSIS REPORT</h1>
  <p style="margin:0 0 5pt 0;color:#334155;font-size:8pt;">
    <strong>Project:</strong> ${escapeHtml(result.projectName)} &nbsp;|&nbsp;
    <strong>Location:</strong> ${escapeHtml(result.locationName)} &nbsp;|&nbsp;
    <strong>Section / Chainage:</strong> ${escapeHtml(result.chainageLabel)} &nbsp;|&nbsp;
    <strong>Domain:</strong> ${escapeHtml(result.mappingDomain)} &nbsp;|&nbsp;
    <strong>Date:</strong> ${escapeHtml(dateStr)}
  </p>

  <h2>1. Executive Context, Geometry, Solver Telemetry &amp; Geological Reference Basis</h2>
  <table>
    <colgroup><col style="width:18%;" /><col style="width:32%;" /><col style="width:18%;" /><col style="width:32%;" /></colgroup>
    <tr>
      <th>Excavation Geometry</th>
      <td>${escapeHtml(result.excavationShapeLabel)} — Span ${fmt(result.spanWidthM)} m × Height ${fmt(result.totalHeightM)} m (R_eq = ${fmt(result.equivalentRadiusM)} m)</td>
      <th>2D CST FEM Mesh &amp; Solver</th>
      <td class="mono">${dm?.nodeCount ?? 0} nodes | ${dm?.elementCount ?? 0} CST elements | ${dm?.dofCount ?? 0} DOFs | PCG iters: B=${dm?.pcgIterationsBefore ?? 0}, A=${dm?.pcgIterationsAfter ?? 0}</td>
    </tr>
    <tr>
      <th>Dominant &amp; Secondary Lithology</th>
      <td><strong>${escapeHtml(result.dominantLithology)}</strong>${result.secondaryLithologies.length > 0 ? ` + ${escapeHtml(result.secondaryLithologies.join(', '))}` : ''} (${escapeHtml(result.weatheringGrade)}, ${escapeHtml(result.strengthGrade)})</td>
      <th>Rock Mass Classifications</th>
      <td class="mono">Q=${result.qValue ?? 'N/A'} (${escapeHtml(result.qClass)}) | RMR89=${result.rmrValue ?? 'N/A'} (${escapeHtml(result.rmrClass)}) | GSI=${result.gsiValue ?? 'N/A'} [${escapeHtml(basis.classificationSourceLabel)}]</td>
    </tr>
    <tr>
      <th>In-Situ Stress &amp; Groundwater</th>
      <td class="mono">σv=${fmt(result.inSituVerticalStressMpa, 3)} MPa | σh=${fmt(result.inSituHorizontalStressMpa, 3)} MPa | p0=${fmt(result.inSituHydrostaticStressMpa, 3)} MPa | p_crit=${fmt(result.criticalSupportPressureMpa, 3)} MPa<br/>${escapeHtml(result.groundwaterSummary)}</td>
      <th>Hoek–Brown Constants &amp; Stage</th>
      <td class="mono">mb=${fmt(result.hoekBrownMb, 4)} | s=${fmt(result.hoekBrownS, 5)} | a=${fmt(result.hoekBrownA, 4)} | Relaxation λ=${fmt(result.relaxationFactorLambda, 2)}</td>
    </tr>
    <tr>
      <th>Active Installed Support</th>
      <td>${escapeHtml(sup.activeSystemsSummary.join(' + ') || 'Unreinforced (No Support Configured)')} — ${escapeHtml(sup.supportStatusMessage)}</td>
      <th>Parameter Provenance Tally</th>
      <td class="mono">Total=${result.parameters.length} | Overridden=${result.overriddenParametersCount} | Ref-Est=${result.estimatedParametersCount} | Missing=${result.missingParametersCount} | Verify: ${countPass}P/${countWarn}W/${countFail}F</td>
    </tr>
    <tr>
      <th>Logged Basis &amp; Structures</th>
      <td colspan="3">${escapeHtml(basis.compositeFormulaLabel)} | <strong>UCS:</strong> ${escapeHtml(basis.loggedUcsSourceLabel)} | <strong>Weathering:</strong> ${escapeHtml(basis.loggedWeatheringSourceLabel)} | <strong>Joints:</strong> ${escapeHtml(basis.loggedJointsSummaryLabel)} | <strong>Structures:</strong> ${escapeHtml(basis.loggedStructuresSummaryLabel)}</td>
    </tr>
    <tr>
      <th>Overall Combined Verdict</th>
      <td><strong>Before:</strong> ${escapeHtml(result.combinedInteraction.combinedStabilityStatusBefore)} &nbsp;|&nbsp; <strong>After:</strong> ${escapeHtml(result.combinedInteraction.combinedStabilityStatusAfter)}</td>
      <th>Engineer Notes</th>
      <td>${escapeHtml(round.femDemAnalysis?.engineerNotes || 'None recorded.')}</td>
    </tr>
  </table>

  <h3>1A. Area-Weighted Logged Lithology Shares</h3>
  <table>
    <colgroup><col style="width:18%;" /><col style="width:17%;" /><col style="width:9%;" /><col style="width:10%;" /><col style="width:10%;" /><col style="width:7%;" /><col style="width:11%;" /><col style="width:18%;" /></colgroup>
    <thead><tr><th>Rock / Unit</th><th>Family</th><th class="num">Weight %</th><th class="num">UCS</th><th class="num">Ei</th><th class="num">mi</th><th class="num">Unit Wt γ</th><th class="num">Basic φ / JRC</th></tr></thead>
    <tbody>${lithoSharesRows}</tbody>
  </table>

  <h3>1B. Strict Engineering Prerequisite Gate Checklist</h3>
  <table>
    <colgroup><col style="width:26%;" /><col style="width:14%;" /><col style="width:60%;" /></colgroup>
    <thead><tr><th>Gate Criterion</th><th style="text-align:center;">Status</th><th>Live Field Data Evidence / Gap</th></tr></thead>
    <tbody>${prereqRows}</tbody>
  </table>

  <div class="page-break"></div>
  <h2>2. Visual Numerical Model Plates (Stage A Before, Stage B After &amp; Ground Reaction Curve)</h2>
  <p style="margin:0 0 4pt 0;font-size:7pt;color:#475569;"><strong>Displayed Contour Field:</strong> ${escapeHtml(captures?.contourLabel || 'displacement')} &nbsp;|&nbsp; <strong>Bolt Vector Summary:</strong> ${escapeHtml(buildBoltForceSummaryText(result))}</p>
  <table style="border:none;">
    <colgroup><col style="width:50%;" /><col style="width:50%;" /></colgroup>
    <tr>
      <td style="border:0.6pt solid #334155;padding:4pt;text-align:center;">
        <div style="font-weight:bold;margin-bottom:3pt;">Stage A — BEFORE SUPPORT (Unreinforced, p_i = 0.000 MPa)</div>
        ${plates.beforePng ? `<img src="${plates.beforePng}" style="width:100%;max-height:82mm;object-fit:contain;" />` : '<em>Image unavailable</em>'}
      </td>
      <td style="border:0.6pt solid #334155;padding:4pt;text-align:center;">
        <div style="font-weight:bold;margin-bottom:3pt;">Stage B — AFTER SUPPORT (λ = ${fmt(result.relaxationFactorLambda, 2)}, p_i = ${fmt(result.femAfter.internalSupportPressureMpa, 3)} MPa)</div>
        ${plates.afterPng ? `<img src="${plates.afterPng}" style="width:100%;max-height:82mm;object-fit:contain;" />` : '<em>Image unavailable</em>'}
      </td>
    </tr>
  </table>
  <table style="border:none;margin-top:4pt;">
    <colgroup><col style="width:58%;" /><col style="width:42%;" /></colgroup>
    <tr>
      <td style="border:0.6pt solid #334155;padding:4pt;text-align:center;">
        <div style="font-weight:bold;margin-bottom:3pt;">Ground Reaction Curve (GRC) &amp; Equilibrium Point</div>
        ${plates.grcPng ? `<img src="${plates.grcPng}" style="width:100%;max-height:54mm;object-fit:contain;" />` : '<em>GRC unavailable</em>'}
      </td>
      <td style="border:0.6pt solid #334155;padding:5pt;font-size:7pt;">
        <strong>Equilibrium &amp; Anchorage Summary</strong><br/>
        • Max Wedge Apex Depth: <strong>${fmt(result.combinedInteraction.maxWedgeApexDepthM)} m</strong><br/>
        • Plastic Depth (Before → After): <strong>${fmt(result.combinedInteraction.plasticZoneDepthBeforeM)} m → ${fmt(result.combinedInteraction.plasticZoneDepthAfterM)} m</strong><br/>
        • Plastic Zone Envelops Wedges: <strong>${result.combinedInteraction.doesPlasticZoneEnvelopWedgesBefore ? 'YES' : 'NO'} (B) → ${result.combinedInteraction.doesPlasticZoneEnvelopWedgesAfter ? 'YES' : 'NO'} (A)</strong><br/>
        • Bolt Length: <strong>${fmt(sup.boltLengthMeters)} m</strong> | Spacing: <strong>${fmt(sup.boltSpacingInPlaneM)}×${fmt(sup.boltSpacingLongitudinalM)} m</strong><br/>
        • Shotcrete (Crown/Wall): <strong>${fmt(sup.shotcreteCrownThicknessMm ?? sup.shotcreteThicknessMm, 0)} / ${fmt(sup.shotcreteWallThicknessMm ?? sup.shotcreteThicknessMm, 0)} mm</strong> (${escapeHtml(sup.shotcreteTypeLabel || 'FRS')})<br/>
        • Bolt Anchorage Margin: <strong>${fmt(result.combinedInteraction.boltAnchorageMarginMeters)} m</strong> (${result.combinedInteraction.isBoltLengthAdequateForYieldAndWedge ? 'ADEQUATE' : 'SHORT'})<br/>
        • Max Bolt Axial Force: <strong>${fmt(dm?.maxBoltAxialForceKn ?? 0, 1)} kN</strong>
      </td>
    </tr>
  </table>

  <div class="page-break"></div>
  <h2>3. Input Parameter Calculation Ledger (Empirical Equations &amp; Live Substitutions)</h2>
  <table>
    <colgroup><col style="width:19%;" /><col style="width:23%;" /><col style="width:38%;" /><col style="width:20%;" /></colgroup>
    <thead><tr><th>Step &amp; Title</th><th>Logged Field Basis</th><th>Governing Formula &amp; Substitution</th><th>Computed Output</th></tr></thead>
    <tbody>${inputStepsHtml}</tbody>
  </table>

  <div class="page-break"></div>
  <h2>4. Complete Geotechnical Parameter Register (${result.parameters.length} Parameters — Used Values, References &amp; Limits)</h2>
  <table>
    <colgroup><col style="width:18%;" /><col style="width:12%;" /><col style="width:11%;" /><col style="width:12%;" /><col style="width:47%;" /></colgroup>
    <thead><tr><th>Parameter (Symbol)</th><th class="num">Used / Ref Value</th><th>Applicable Range</th><th>Provenance</th><th>Source, Correlation Formula, Applicability &amp; Missing-Input Impact</th></tr></thead>
    <tbody>${paramRowsHtml}</tbody>
  </table>

  <div class="page-break"></div>
  <h2>5. Numerical Modeling Workflow (2D CST Plane-Strain FEM + Goodman–Shi DEM + Staging)</h2>
  <table>
    <colgroup><col style="width:18%;" /><col style="width:26%;" /><col style="width:31%;" /><col style="width:25%;" /></colgroup>
    <thead><tr><th>Stage / Module</th><th>Solver Method &amp; Live Config</th><th>Mathematical / Constitutive Law</th><th>Computed Outcome</th></tr></thead>
    <tbody>${modelStepsHtml}</tbody>
  </table>

  <h2>6. Before-Support vs. After-Support Response Comparison (Separate Crown, Wall &amp; Invert)</h2>
  <table>
    <colgroup><col style="width:28%;" /><col style="width:8%;" /><col style="width:21%;" /><col style="width:21%;" /><col style="width:22%;" /></colgroup>
    <thead><tr><th>Engineering Response Metric</th><th style="text-align:center;">Unit</th><th>BEFORE SUPPORT (p_i = 0)</th><th>AFTER SUPPORT (λ=${fmt(result.relaxationFactorLambda, 2)})</th><th>Net Change (After − Before)</th></tr></thead>
    <tbody>${comparisonRows}</tbody>
  </table>
  <h3>6A. Coupled FEM–DEM Interaction &amp; Engineering Synthesis</h3>
  <ul>${synthesisHtml}</ul>

  <div class="page-break"></div>
  <h2>7. Support System Breakdown &amp; Per-Support FEM / DEM Mechanics Relation</h2>
  <table>
    <colgroup><col style="width:16%;" /><col style="width:21%;" /><col style="width:18%;" /><col style="width:45%;" /></colgroup>
    <thead><tr><th>Support Element</th><th>Configured Spec</th><th>p_eq / k_sup / DEM</th><th>Formula &amp; Coupled FEM / DEM Action Mechanism</th></tr></thead>
    <tbody>${supportRelHtml}</tbody>
  </table>

  <h2>8. Criticality Diagnosis (${escapeHtml(diag.criticalityDiagnosis.overallStatus)}) &amp; Solver-Verified Recommended Support Plan</h2>
  <table>
    <colgroup><col style="width:10%;" /><col style="width:24%;" /><col style="width:32%;" /><col style="width:34%;" /></colgroup>
    <thead><tr><th>Severity</th><th>Calculated Reason / Code</th><th>Formula &amp; Deficit</th><th>Engineering Explanation</th></tr></thead>
    <tbody>${critReasonsHtml}</tbody>
  </table>
  ${recPlanHtml}

  <div class="page-break"></div>
  <h2>9. Automated Engineering Verification Matrix (${countPass} PASS | ${countWarn} WARN | ${countFail} FAIL)</h2>
  <table>
    <colgroup><col style="width:24%;" /><col style="width:9%;" /><col style="width:25%;" /><col style="width:42%;" /></colgroup>
    <thead><tr><th>Verification Criterion</th><th style="text-align:center;">Status</th><th>Measured Value</th><th>Target Criterion &amp; Method</th></tr></thead>
    <tbody>${verifyRowsHtml}</tbody>
  </table>

  <h2>10. DEM Discrete Key-Block &amp; Wedge Limit-Equilibrium Table (All ${result.demKeyBlocks.length} Wedges)</h2>
  <table>
    <colgroup><col style="width:13%;" /><col style="width:15%;" /><col style="width:15%;" /><col style="width:14%;" /><col style="width:16%;" /><col style="width:9%;" /><col style="width:9%;" /><col style="width:9%;" /></colgroup>
    <thead><tr><th>Block / Zone</th><th>Sets / Failure Mode</th><th>Apex / Width / Area / Wt</th><th>Driving / Resisting (kN/m)</th><th>Support Breakdown &amp; Anchor</th><th>Disp (B→A)</th><th>FoS Before</th><th>FoS After</th></tr></thead>
    <tbody>${blockRowsHtml}</tbody>
  </table>

  <div class="page-break"></div>
  <h2>11. DEM Discrete Joint Planes Register (All ${result.demJointPlanes.length} Planes)</h2>
  <table>
    <colgroup><col style="width:12%;" /><col style="width:8%;" /><col style="width:10%;" /><col style="width:9%;" /><col style="width:10%;" /><col style="width:10%;" /><col style="width:11%;" /><col style="width:10%;" /><col style="width:11%;" /><col style="width:9%;" /></colgroup>
    <thead><tr><th>Plane / Panel</th><th>Dip / Dir</th><th>L / Apert</th><th>JRC / JCS</th><th>φj / cj</th><th>Kn / Ks</th><th>σn / τ</th><th>τf (B→A)</th><th>ΔApert / Slip</th><th>FoS (B→A)</th></tr></thead>
    <tbody>${jointRowsHtml}</tbody>
  </table>

  <h2>12. Critical &amp; Cardinal 2D CST FEM Mesh Element Stress Table (${keyElems.length} of ${result.meshElements.length} Elements; * = Yielded)</h2>
  <table>
    <colgroup><col style="width:16%;" /><col style="width:14%;" /><col style="width:9%;" /><col style="width:13%;" /><col style="width:13%;" /><col style="width:9%;" /><col style="width:14%;" /><col style="width:12%;" /></colgroup>
    <thead><tr><th>Location / Element</th><th>Lithology</th><th>r/R / θ</th><th>σ1 / σ3 (MPa)</th><th>σθ / σr (MPa)</th><th>τmax (MPa)</th><th>u (mm) / ε (%)</th><th>FoS (B→A)</th></tr></thead>
    <tbody>${elemRowsHtml}</tbody>
  </table>

  <div class="page-break"></div>
  <h2>13. Ground Reaction Curve (GRC) Coordinate Data Table (${result.grcCurve.length} Points)</h2>
  <table>
    <colgroup><col style="width:10%;" /><col style="width:22%;" /><col style="width:23%;" /><col style="width:23%;" /><col style="width:22%;" /></colgroup>
    <thead><tr><th style="text-align:center;">Pt #</th><th class="num">Support Pressure p_i (MPa)</th><th class="num">Radial Disp u_r (mm)</th><th class="num">Plastic Radius R_p (m)</th><th class="num">Yield Depth d_p (m)</th></tr></thead>
    <tbody>${grcRowsHtml}</tbody>
  </table>

  <h2>14. Governing Methodology, Literature Citations &amp; Engineering Limitations</h2>
  <table>
    <colgroup><col style="width:20%;" /><col style="width:26%;" /><col style="width:22%;" /><col style="width:32%;" /></colgroup>
    <thead><tr><th>Model / Method</th><th>Governing Formula Summary</th><th>Reference Citation</th><th>Key Engineering Limitation</th></tr></thead>
    <tbody>${methRowsHtml}</tbody>
  </table>

  <h3>Engineer Review &amp; Approval Sign-Off</h3>
  <table>
    <colgroup><col style="width:33.3%;" /><col style="width:33.3%;" /><col style="width:33.4%;" /></colgroup>
    <thead><tr><th>Prepared By (Site Geologist / Eng.)</th><th>Checked By (Senior Geotechnical Eng.)</th><th>Approved By (Lead / Resident Eng.)</th></tr></thead>
    <tbody>
      <tr>
        <td style="height:18mm;">Name: ___________________________<br/><br/>Sign: _______________ Date: ________</td>
        <td style="height:18mm;">Name: ___________________________<br/><br/>Sign: _______________ Date: ________</td>
        <td style="height:18mm;">Name: ___________________________<br/><br/>Sign: _______________ Date: ________</td>
      </tr>
    </tbody>
  </table>
</div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const cleanChain = result.chainageLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerSafeBlobDownload(blob, `ESWA_FEM_DEM_Complete_Report_${cleanChain}.doc`);
}

interface PdfTableCol {
  header: string;
  frac: number;
  align?: 'left' | 'center' | 'right';
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const safeMax = Math.max(20, maxWidth);
  const rawParas = String(text ?? '').replace(/\r/g, '').split('\n');
  const out: string[] = [];

  for (const para of rawParas) {
    if (!para.trim()) {
      out.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= safeMax) {
        current = candidate;
      } else {
        if (current) out.push(current);
        if (ctx.measureText(word).width > safeMax) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > safeMax && chunk) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) out.push(current);
  }
  return out.length > 0 ? out : [''];
}

export async function exportCompleteFemDemPdfReport(
  result: CompleteFemDemAnalysisResult,
  round: FieldExcavationRound,
  captures?: FemDemReportSvgCaptures
): Promise<void> {
  const plates = await resolveVisualPlates(result, captures);
  const [imgBefore, imgAfter, imgGrc] = await Promise.all([
    loadImage(plates.beforePng),
    loadImage(plates.afterPng),
    loadImage(plates.grcPng),
  ]);

  const DPI_SCALE = 2.0;
  const W = 1754;
  const H = 1240;
  const M = 32;
  const CONTENT_W = W - M * 2;
  const HEADER_H = 54;
  const FOOTER_Y = H - 30;
  const MAX_Y = FOOTER_Y - 12;

  const dateStr = round.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10);
  const diag = result.detailedEngineeringReport;
  const basis = result.loggedReferenceBasis;
  const pre = result.prerequisites;
  const sup = result.supportBreakdown;
  const dm = result.domainMeta;
  const keyElems = selectKeyFemElements(result);

  const countPass = diag.verificationChecks.filter((v) => v.status === 'PASS').length;
  const countWarn = diag.verificationChecks.filter((v) => v.status === 'WARN').length;
  const countFail = diag.verificationChecks.filter((v) => v.status === 'FAIL').length;

  const pages: HTMLCanvasElement[] = [];
  let canvas!: HTMLCanvasElement;
  let ctx!: CanvasRenderingContext2D;
  let y = 0;

  const startPage = () => {
    canvas = document.createElement('canvas');
    canvas.width = Math.round(W * DPI_SCALE);
    canvas.height = Math.round(H * DPI_SCALE);
    ctx = canvas.getContext('2d')!;
    ctx.scale(DPI_SCALE, DPI_SCALE);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, W - 36, H - 36);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(M, 26, CONTENT_W, HEADER_H - 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      'ESWA GEOLOGICAL MAPPER — COMPLETE A–Z FEM & DEM GEOTECHNICAL ANALYSIS REPORT',
      M + 12,
      46
    );
    ctx.fillStyle = '#bae6fd';
    ctx.font = '11px monospace';
    ctx.fillText(
      `Project: ${result.projectName}  |  Location: ${result.locationName}  |  Section: ${result.chainageLabel}  |  ${result.excavationShapeLabel}  |  Date: ${dateStr}`,
      M + 12,
      62
    );

    pages.push(canvas);
    y = 26 + HEADER_H;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > MAX_Y) {
      startPage();
    }
  };

  const drawSectionTitle = (title: string) => {
    ensureSpace(34);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(M, y, CONTENT_W, 24);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(M, y, 5, 24);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.strokeRect(M, y, CONTENT_W, 24);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title.toUpperCase(), M + 12, y + 16);
    y += 28;
  };

  const drawParagraph = (text: string, font = '10.5px Arial, sans-serif', color = '#334155', lineH = 14) => {
    ctx.font = font;
    const lines = wrapTextLines(ctx, text, CONTENT_W - 12);
    ensureSpace(lines.length * lineH + 6);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    lines.forEach((ln) => {
      if (y + lineH > MAX_Y) startPage();
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.fillText(ln, M + 4, y + 11);
      y += lineH;
    });
    y += 4;
  };

  const drawTable = (
    cols: PdfTableCol[],
    rows: string[][],
    opts?: {
      fontSize?: number;
      headerFontSize?: number;
      rowColorFn?: (rowIdx: number, colIdx: number) => string | undefined;
    }
  ) => {
    const fSize = opts?.fontSize ?? 9.2;
    const hSize = opts?.headerFontSize ?? 9.4;
    const lineH = Math.ceil(fSize * 1.32);
    const padX = 5;
    const padY = 4;
    const colXs: number[] = [];
    const colWs: number[] = [];
    let cx = M;
    cols.forEach((c) => {
      const cw = c.frac * CONTENT_W;
      colXs.push(cx);
      colWs.push(cw);
      cx += cw;
    });

    const drawHeader = () => {
      ctx.font = `bold ${hSize}px Arial, sans-serif`;
      const wrappedH = cols.map((c, ci) => wrapTextLines(ctx, c.header, colWs[ci] - padX * 2));
      const maxH = Math.max(1, ...wrappedH.map((w) => w.length));
      const rowH = maxH * (lineH + 0.5) + padY * 2;
      ensureSpace(rowH + 18);

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(M, y, CONTENT_W, rowH);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(M, y, CONTENT_W, rowH);

      cols.forEach((c, ci) => {
        if (ci > 0) {
          ctx.beginPath();
          ctx.moveTo(colXs[ci], y);
          ctx.lineTo(colXs[ci], y + rowH);
          ctx.stroke();
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(colXs[ci] + 1, y + 1, colWs[ci] - 2, rowH - 2);
        ctx.clip();
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${hSize}px Arial, sans-serif`;
        ctx.textAlign = c.align || 'left';
        const tx =
          c.align === 'right'
            ? colXs[ci] + colWs[ci] - padX
            : c.align === 'center'
            ? colXs[ci] + colWs[ci] / 2
            : colXs[ci] + padX;
        wrappedH[ci].forEach((ln, li) => {
          ctx.fillText(ln, tx, y + padY + (li + 0.82) * (lineH + 0.5));
        });
        ctx.restore();
      });
      y += rowH;
    };

    drawHeader();

    rows.forEach((row, rIdx) => {
      ctx.font = `${fSize}px Arial, sans-serif`;
      const wrapped = cols.map((_, ci) =>
        wrapTextLines(ctx, row[ci] ?? '', colWs[ci] - padX * 2)
      );
      const maxLines = Math.max(1, ...wrapped.map((w) => w.length));
      const rowH = Math.min(MAX_Y - 120, maxLines * lineH + padY * 2);

      if (y + rowH > MAX_Y) {
        startPage();
        drawHeader();
      }

      if (rIdx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(M, y, CONTENT_W, rowH);
      }
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(M, y, CONTENT_W, rowH);

      cols.forEach((c, ci) => {
        if (ci > 0) {
          ctx.beginPath();
          ctx.moveTo(colXs[ci], y);
          ctx.lineTo(colXs[ci], y + rowH);
          ctx.stroke();
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(colXs[ci] + 1, y + 1, colWs[ci] - 2, rowH - 2);
        ctx.clip();
        ctx.fillStyle = opts?.rowColorFn?.(rIdx, ci) || '#0f172a';
        ctx.font = `${ci === 0 ? 'bold ' : ''}${fSize}px Arial, sans-serif`;
        ctx.textAlign = c.align || 'left';
        const tx =
          c.align === 'right'
            ? colXs[ci] + colWs[ci] - padX
            : c.align === 'center'
            ? colXs[ci] + colWs[ci] / 2
            : colXs[ci] + padX;
        wrapped[ci].forEach((ln, li) => {
          const ly = y + padY + (li + 0.8) * lineH;
          if (ly < y + rowH - 1) ctx.fillText(ln, tx, ly);
        });
        ctx.restore();
      });
      y += rowH;
    });
    y += 10;
  };

  startPage();
  drawSectionTitle('1. Executive Context, Geometry, Solver Telemetry & Geological Basis');
  drawTable(
    [
      { header: 'Item', frac: 0.18 },
      { header: 'Live Value / Evidence', frac: 0.32 },
      { header: 'Item', frac: 0.18 },
      { header: 'Live Value / Evidence', frac: 0.32 },
    ],
    [
      [
        'Excavation Geometry',
        `${result.excavationShapeLabel} | Span ${fmt(result.spanWidthM)}m × H ${fmt(result.totalHeightM)}m | R_eq=${fmt(result.equivalentRadiusM)}m`,
        '2D CST Mesh & Solver',
        `${dm?.nodeCount ?? 0} nodes | ${dm?.elementCount ?? 0} elements | ${dm?.dofCount ?? 0} DOFs | PCG iters B=${dm?.pcgIterationsBefore ?? 0} / A=${dm?.pcgIterationsAfter ?? 0}`,
      ],
      [
        'Lithology & Weathering',
        `${result.dominantLithology}${result.secondaryLithologies.length > 0 ? ` + ${result.secondaryLithologies.join(', ')}` : ''} (${result.weatheringGrade}, ${result.strengthGrade})`,
        'Classifications',
        `Q=${result.qValue ?? 'N/A'} (${result.qClass}) | RMR89=${result.rmrValue ?? 'N/A'} (${result.rmrClass}) | GSI=${result.gsiValue ?? 'N/A'} [${basis.classificationSourceLabel}]`,
      ],
      [
        'In-Situ Stress & Water',
        `σv=${fmt(result.inSituVerticalStressMpa, 3)} MPa | σh=${fmt(result.inSituHorizontalStressMpa, 3)} MPa | p0=${fmt(result.inSituHydrostaticStressMpa, 3)} MPa | p_crit=${fmt(result.criticalSupportPressureMpa, 3)} MPa | ${result.groundwaterSummary}`,
        'Hoek–Brown & Staging',
        `mb=${fmt(result.hoekBrownMb, 4)} | s=${fmt(result.hoekBrownS, 5)} | a=${fmt(result.hoekBrownA, 4)} | Relaxation λ=${fmt(result.relaxationFactorLambda, 2)}`,
      ],
      [
        'Active Support Systems',
        `${sup.activeSystemsSummary.join(' + ') || 'Unreinforced (None)'} — ${sup.supportStatusMessage}`,
        'Provenance & Verification',
        `Params: ${result.parameters.length} total (${result.overriddenParametersCount} ovr, ${result.estimatedParametersCount} ref, ${result.missingParametersCount} miss) | Verify: ${countPass}P/${countWarn}W/${countFail}F`,
      ],
      [
        'Overall Status (B / A)',
        `Before: ${result.combinedInteraction.combinedStabilityStatusBefore} | After: ${result.combinedInteraction.combinedStabilityStatusAfter}`,
        'Engineer Notes',
        round.femDemAnalysis?.engineerNotes || 'None recorded.',
      ],
    ],
    { fontSize: 9.0 }
  );

  drawSectionTitle('1A. Area-Weighted Logged Lithology Shares');
  drawTable(
    [
      { header: 'Rock / Unit', frac: 0.2 },
      { header: 'Family', frac: 0.16 },
      { header: 'Wt %', frac: 0.08, align: 'right' },
      { header: 'UCS (MPa)', frac: 0.1, align: 'right' },
      { header: 'Ei (GPa)', frac: 0.1, align: 'right' },
      { header: 'mi', frac: 0.07, align: 'right' },
      { header: 'γ (kN/m³)', frac: 0.1, align: 'right' },
      { header: 'Basic φ / JRC', frac: 0.19, align: 'right' },
    ],
    basis.lithologyShares.length > 0
      ? basis.lithologyShares.map((s) => [
          s.rockName,
          `${s.rockFamily}${s.isFaultOrShearZone ? ' [FAULT]' : ''}`,
          `${fmt(s.weightPct, 1)}%`,
          fmt(s.ucsMpa, 1),
          fmt(s.eiGpa, 2),
          fmt(s.mi, 1),
          fmt(s.unitWeightKnM3, 1),
          `${fmt(s.basicFrictionDeg, 1)}° / JRC ${fmt(s.defaultJrc, 1)}`,
        ])
      : [['Unmapped Rock Mass Baseline', '—', '100.0%', '—', '—', '—', '—', '—']],
    { fontSize: 8.8 }
  );

  drawSectionTitle('1B. Strict Engineering Prerequisite Gate Checklist');
  drawTable(
    [
      { header: 'Gate Criterion', frac: 0.28 },
      { header: 'Status', frac: 0.12, align: 'center' },
      { header: 'Live Field Data Evidence / Gap', frac: 0.6 },
    ],
    [
      ['Classification (Q / RMR / GSI)', pre.hasClassification ? 'YES' : 'NO', `RMR=${pre.hasRmr ? 'Yes' : 'No'}, Q=${pre.hasQ ? 'Yes' : 'No'}, GSI=${pre.hasGsi ? 'Yes' : 'No'}`],
      ['Rock Strength / Lithology', pre.hasRockStrengthOrLithology ? 'YES' : 'NO', `Mapped Lithology=${pre.hasMappedLithology ? 'Yes' : 'No'}, Weathering & Strength=${pre.hasWeatheringAndStrength ? 'Yes' : 'No'}`],
      ['Overburden Depth', pre.hasOverburden ? 'YES' : 'NO', `σv = ${fmt(result.inSituVerticalStressMpa, 3)} MPa`],
      ['Discontinuities for DEM', pre.hasDiscontinuitiesForDem ? 'YES' : 'NO', `${basis.activeDiscontinuitySetsCount} sets, ${basis.mappedJointTracesCount} traces, ${basis.mappedFaultOrShearCount} faults/shears`],
      ['Before-Support Ready Gate', pre.isBeforeAnalysisReady ? 'READY' : 'BLOCKED', pre.missingBeforeRequirements.join('; ') || 'All prerequisites satisfied'],
      ['After-Support Ready Gate', pre.isAfterAnalysisReady ? 'READY' : 'PENDING', pre.missingAfterRequirements.join('; ') || (sup.isSupportConfirmedInstalled ? 'Support installed & solved' : 'No support configured')],
    ],
    {
      fontSize: 8.8,
      rowColorFn: (ri, ci) =>
        ci === 1
          ? ([pre.hasClassification, pre.hasRockStrengthOrLithology, pre.hasOverburden, pre.hasDiscontinuitiesForDem, pre.isBeforeAnalysisReady, pre.isAfterAnalysisReady][ri]
              ? '#047857'
              : '#be123c')
          : undefined,
    }
  );

  startPage();
  drawSectionTitle(`2. Visual Model Plates — Contour Field: ${(captures?.contourLabel || 'displacement').toUpperCase()} & Ground Reaction Curve`);
  const imgBoxW = (CONTENT_W - 14) / 2;
  const imgBoxH = 540;
  const drawImgBox = (img: HTMLImageElement | null, x: number, boxY: number, w: number, h: number, caption: string) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, boxY, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, boxY, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(caption, x + w / 2, boxY + 17);
    if (img) {
      const availW = w - 16;
      const availH = h - 30;
      const sc = Math.min(availW / img.width, availH / img.height);
      const dw = img.width * sc;
      const dh = img.height * sc;
      ctx.drawImage(img, x + (w - dw) / 2, boxY + 24 + (availH - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.fillText('Image unavailable', x + w / 2, boxY + h / 2);
    }
  };
  drawImgBox(imgBefore, M, y, imgBoxW, imgBoxH, 'Stage A — BEFORE SUPPORT (Unreinforced, p_i = 0.000 MPa)');
  drawImgBox(
    imgAfter,
    M + imgBoxW + 14,
    y,
    imgBoxW,
    imgBoxH,
    `Stage B — AFTER SUPPORT (λ = ${fmt(result.relaxationFactorLambda, 2)}, p_i = ${fmt(result.femAfter.internalSupportPressureMpa, 3)} MPa)`
  );
  y += imgBoxH + 14;

  const grcW = CONTENT_W * 0.58;
  const grcH = 440;
  drawImgBox(imgGrc, M, y, grcW, grcH, 'Ground Reaction Curve (GRC) & Support Reaction Line');
  const noteX = M + grcW + 14;
  const noteW = CONTENT_W - grcW - 14;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(noteX, y, noteW, grcH);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(noteX, y, noteW, grcH);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Equilibrium, Support & Bolt Summary', noteX + 14, y + 26);
  const summaryBullets = [
    `• ${buildBoltForceSummaryText(result)}`,
    `• Max Wedge Apex Depth: ${fmt(result.combinedInteraction.maxWedgeApexDepthM)} m`,
    `• Plastic Yield Depth: ${fmt(result.combinedInteraction.plasticZoneDepthBeforeM)} m (Before) → ${fmt(result.combinedInteraction.plasticZoneDepthAfterM)} m (After)`,
    `• Plastic Zone Envelops Wedges: ${result.combinedInteraction.doesPlasticZoneEnvelopWedgesBefore ? 'YES' : 'NO'} (B) → ${result.combinedInteraction.doesPlasticZoneEnvelopWedgesAfter ? 'YES' : 'NO'} (A)`,
    `• Bolt Length: ${fmt(sup.boltLengthMeters)} m | Pattern: ${fmt(sup.boltSpacingInPlaneM)} × ${fmt(sup.boltSpacingLongitudinalM)} m`,
    `• Shotcrete Crown / Wall: ${fmt(sup.shotcreteCrownThicknessMm ?? sup.shotcreteThicknessMm, 0)} / ${fmt(sup.shotcreteWallThicknessMm ?? sup.shotcreteThicknessMm, 0)} mm (${sup.shotcreteTypeLabel || 'FRS'})`,
    `• Anchorage Margin: ${fmt(result.combinedInteraction.boltAnchorageMarginMeters)} m (${result.combinedInteraction.isBoltLengthAdequateForYieldAndWedge ? 'ADEQUATE' : 'SHORT'})`,
    `• Max Bolt Axial Force: ${fmt(dm?.maxBoltAxialForceKn ?? 0, 1)} kN`,
    `• Invert Heave: ${fmt(result.femBefore.invertHeaveMm)} mm → ${fmt(result.femAfter.invertHeaveMm)} mm`,
  ];
  let ny = y + 54;
  ctx.font = '10.5px Arial, sans-serif';
  summaryBullets.forEach((b) => {
    const lines = wrapTextLines(ctx, b, noteW - 28);
    lines.forEach((ln) => {
      if (ny < y + grcH - 12) {
        ctx.fillStyle = '#1e293b';
        ctx.fillText(ln, noteX + 14, ny);
        ny += 16;
      }
    });
    ny += 6;
  });

  startPage();
  drawSectionTitle('3. Input Parameter Calculation Ledger (Formulas & Live Substitutions)');
  drawTable(
    [
      { header: 'Step & Title', frac: 0.2 },
      { header: 'Logged Field Basis', frac: 0.22 },
      { header: 'Governing Formula & Substitution', frac: 0.38 },
      { header: 'Computed Output', frac: 0.2 },
    ],
    diag.inputDerivationSteps.map((s) => [
      `${s.stepNumber}. ${s.title}`,
      s.loggedBasis,
      `Formula: ${s.formula}\nSubst: ${s.substitutedCalc}`,
      s.outputSummary,
    ]),
    { fontSize: 8.6 }
  );

  drawSectionTitle(`4. Complete Geotechnical Parameter Register (${result.parameters.length} Parameters)`);
  drawTable(
    [
      { header: 'Parameter (Symbol)', frac: 0.17 },
      { header: 'Used / Ref Value', frac: 0.12, align: 'right' },
      { header: 'Range', frac: 0.11 },
      { header: 'Provenance', frac: 0.12 },
      { header: 'Source, Formula, Applicability & Missing Impact', frac: 0.48 },
    ],
    result.parameters.map((p) => [
      `${p.label} (${p.symbol})\n[${p.category}]`,
      `${p.value} ${p.unit}\nRef: ${p.defaultReferenceValue}`,
      p.applicableRange,
      p.provenanceBadge,
      `Source: ${p.referenceSource}${p.correlationFormula ? `\nFormula: ${p.correlationFormula}` : ''}\nLimits: ${p.applicabilityAndLimitation}${p.importanceIfMissing ? `\nIf Missing: ${p.importanceIfMissing}` : ''}`,
    ]),
    {
      fontSize: 8.0,
      rowColorFn: (ri, ci) => {
        if (ci !== 3) return undefined;
        const prov = result.parameters[ri]?.provenance;
        return prov === 'REFERENCE_ESTIMATED'
          ? '#b45309'
          : prov === 'MISSING_INPUT'
          ? '#be123c'
          : prov === 'ENGINEER_OVERRIDE'
          ? '#6d28d9'
          : '#047857';
      },
    }
  );

  drawSectionTitle('5. Numerical Modeling Workflow (2D CST FEM + Goodman–Shi DEM + Staging)');
  drawTable(
    [
      { header: 'Numerical Stage', frac: 0.18 },
      { header: 'Solver & Live Config', frac: 0.26 },
      { header: 'Mathematical Law', frac: 0.32 },
      { header: 'Computed Outcome', frac: 0.24 },
    ],
    diag.numericalModelingSteps.map((m) => [
      m.stageName,
      `${m.solverMethod}\n${m.liveConfiguration}`,
      m.mathematicalLaw,
      m.computedOutcome,
    ]),
    { fontSize: 8.4 }
  );

  drawSectionTitle('6. Before-Support vs. After-Support Response Comparison (Separate Crown, Wall & Invert)');
  drawTable(
    [
      { header: 'Engineering Response Metric', frac: 0.29 },
      { header: 'Unit', frac: 0.08, align: 'center' },
      { header: 'BEFORE SUPPORT (p_i = 0)', frac: 0.21 },
      { header: `AFTER SUPPORT (λ=${fmt(result.relaxationFactorLambda, 2)})`, frac: 0.21 },
      { header: 'Net Change (A − B)', frac: 0.21 },
    ],
    [
      ['Internal Support Pressure (p_i)', 'MPa', '0.000', fmt(result.femAfter.internalSupportPressureMpa, 3), deltaStr(result.femAfter.internalSupportPressureMpa, 0, 3, 'MPa')],
      ['Plastic Zone R_p / Depth d_p', 'm', `R_p=${fmt(result.femBefore.plasticZoneRadiusMeters)} | d_p=${fmt(result.femBefore.plasticZoneDepthMeters)}`, `R_p=${fmt(result.femAfter.plasticZoneRadiusMeters)} | d_p=${fmt(result.femAfter.plasticZoneDepthMeters)}`, deltaStr(result.femAfter.plasticZoneDepthMeters, result.femBefore.plasticZoneDepthMeters, 2, 'm')],
      ['Crown Displacement (u_crown)', 'mm', fmt(result.femBefore.crownDisplacementMm), fmt(result.femAfter.crownDisplacementMm), deltaStr(result.femAfter.crownDisplacementMm, result.femBefore.crownDisplacementMm, 2, 'mm')],
      ['Sidewall Disp (u_wall) & Conv %', 'mm (%)', `${fmt(result.femBefore.sidewallDisplacementMm)} (${fmt(result.femBefore.tunnelConvergencePct)}%)`, `${fmt(result.femAfter.sidewallDisplacementMm)} (${fmt(result.femAfter.tunnelConvergencePct)}%)`, deltaStr(result.femAfter.sidewallDisplacementMm, result.femBefore.sidewallDisplacementMm, 2, 'mm')],
      ['Invert Heave (u_invert)', 'mm', fmt(result.femBefore.invertHeaveMm), fmt(result.femAfter.invertHeaveMm), deltaStr(result.femAfter.invertHeaveMm, result.femBefore.invertHeaveMm, 2, 'mm')],
      ['Peak Total Disp (u_max)', 'mm', fmt(result.femBefore.maxDisplacementMm), fmt(result.femAfter.maxDisplacementMm), deltaStr(result.femAfter.maxDisplacementMm, result.femBefore.maxDisplacementMm, 2, 'mm')],
      ['Max Tangential Stress (σ_θ,max)', 'MPa', fmt(result.femBefore.maxTangentialStressMpa), fmt(result.femAfter.maxTangentialStressMpa), deltaStr(result.femAfter.maxTangentialStressMpa, result.femBefore.maxTangentialStressMpa, 2, 'MPa')],
      ['Max Shear Strain (γ_max)', '%', fmt(result.femBefore.maxShearStrainPct, 3), fmt(result.femAfter.maxShearStrainPct, 3), deltaStr(result.femAfter.maxShearStrainPct, result.femBefore.maxShearStrainPct, 3, '%')],
      ['Yielded CST Elements', '%', `${fmt(result.femBefore.yieldedElementsPct, 1)}%`, `${fmt(result.femAfter.yieldedElementsPct, 1)}%`, deltaStr(result.femAfter.yieldedElementsPct, result.femBefore.yieldedElementsPct, 1, '%')],
      ['FEM Factor of Safety (FoS_FEM)', 'ratio', `${fmt(result.femBefore.continuumFactorOfSafety)} (${result.femBefore.stabilityStatus})`, `${fmt(result.femAfter.continuumFactorOfSafety)} (${result.femAfter.stabilityStatus})`, deltaStr(result.femAfter.continuumFactorOfSafety, result.femBefore.continuumFactorOfSafety, 2)],
      ['DEM Min Key-Block FoS', 'ratio', result.demKeyBlocks.length > 0 ? fmt(result.minBlockFosBefore) : 'N/A', result.demKeyBlocks.length > 0 ? fmt(result.minBlockFosAfter) : 'N/A', result.demKeyBlocks.length > 0 ? deltaStr(result.minBlockFosAfter, result.minBlockFosBefore, 2) : 'No DEM wedges'],
      ['DEM Max Opening / Max Slip', 'mm', `${fmt(result.maxJointOpeningBeforeMm)} / ${fmt(result.maxJointSlipBeforeMm)}`, `${fmt(result.maxJointOpeningAfterMm)} / ${fmt(result.maxJointSlipAfterMm)}`, `Δopen ${deltaStr(result.maxJointOpeningAfterMm, result.maxJointOpeningBeforeMm, 2)}`],
    ],
    { fontSize: 8.6 }
  );

  result.combinedInteraction.engineeringSynthesis.forEach((line) => drawParagraph(`• ${line}`, '9.2px Arial, sans-serif', '#1e293b', 13));

  drawSectionTitle('7. Support System Breakdown & Per-Support FEM / DEM Mechanics Relation');
  drawTable(
    [
      { header: 'Support Element', frac: 0.16 },
      { header: 'Configured Spec', frac: 0.21 },
      { header: 'p_eq / k_sup / DEM', frac: 0.19 },
      { header: 'Formula & Coupled FEM / DEM Action Mechanism', frac: 0.44 },
    ],
    diag.supportRelations.map((sr) => [
      `${sr.name}\n[${sr.active ? 'ACTIVE' : 'OFF'}]`,
      sr.specSummary,
      `p=${sr.pressureLabel}\nk=${sr.stiffnessLabel}\nDEM=${sr.demContributionLabel}`,
      `Formula: ${sr.calculationFormula}\nFEM: ${sr.femMechanism}\nDEM: ${sr.demMechanism}`,
    ]),
    {
      fontSize: 8.1,
      rowColorFn: (ri, ci) =>
        ci === 0 ? (diag.supportRelations[ri]?.active ? '#047857' : '#64748b') : undefined,
    }
  );

  drawSectionTitle(`8. Criticality Diagnosis (${diag.criticalityDiagnosis.overallStatus}) & Recommended Support Plan`);
  drawTable(
    [
      { header: 'Severity', frac: 0.1 },
      { header: 'Calculated Reason', frac: 0.24 },
      { header: 'Formula & Deficit', frac: 0.32 },
      { header: 'Engineering Explanation', frac: 0.34 },
    ],
    diag.criticalityDiagnosis.reasons.map((r) => [r.severity, `${r.title}\n(${r.code})`, r.calculatedFormula, r.explanation]),
    {
      fontSize: 8.3,
      rowColorFn: (ri, ci) => {
        if (ci !== 0) return undefined;
        const sev = diag.criticalityDiagnosis.reasons[ri]?.severity;
        return sev === 'CRITICAL' ? '#be123c' : sev === 'MODERATE' ? '#b45309' : '#047857';
      },
    }
  );

  if (diag.recommendedSupport) {
    const rec = diag.recommendedSupport;
    drawParagraph(
      `RECOMMENDED SUPPORT (Target FoS ≥ ${fmt(rec.targetFos)}): ${rec.summaryLabel} | Predicted FoS_FEM=${fmt(rec.verifiedFemFos)}${rec.verifiedDemFos !== null ? `, FoS_DEM=${fmt(rec.verifiedDemFos)}` : ''}, u_crown=${fmt(rec.verifiedCrownDispMm)}mm, u_max=${fmt(rec.verifiedMaxDispMm)}mm, d_p=${fmt(rec.verifiedPlasticDepthM)}m, p_eq=${fmt(rec.verifiedTotalPressureMpa, 3)}MPa — ${rec.verificationNote}`,
      'bold 9.2px Arial, sans-serif',
      '#065f46',
      13
    );
    drawTable(
      [
        { header: 'Support Element', frac: 0.19 },
        { header: 'Current Spec', frac: 0.23 },
        { header: 'Recommended Upgrade', frac: 0.27 },
        { header: 'Engineering Justification', frac: 0.31 },
      ],
      rec.changesList.map((c) => [c.element, c.currentSpec, c.recommendedSpec, c.engineeringReason]),
      { fontSize: 8.3, rowColorFn: (_, ci) => (ci === 2 ? '#047857' : undefined) }
    );
  }

  drawSectionTitle(`9. Automated Engineering Verification Matrix (${countPass} PASS | ${countWarn} WARN | ${countFail} FAIL)`);
  drawTable(
    [
      { header: 'Verification Criterion', frac: 0.25 },
      { header: 'Status', frac: 0.08, align: 'center' },
      { header: 'Measured Value', frac: 0.25 },
      { header: 'Target Criterion & Method', frac: 0.42 },
    ],
    diag.verificationChecks.map((v) => [
      v.criterion,
      v.status,
      v.measuredValue,
      `Target: ${v.targetCriterion}\n${v.verificationMethod}`,
    ]),
    {
      fontSize: 8.2,
      rowColorFn: (ri, ci) => {
        if (ci !== 1) return undefined;
        const st = diag.verificationChecks[ri]?.status;
        return st === 'PASS' ? '#047857' : st === 'WARN' ? '#b45309' : '#be123c';
      },
    }
  );

  drawSectionTitle(`10. DEM Discrete Key-Block & Wedge Limit-Equilibrium Table (${result.demKeyBlocks.length} Wedges)`);
  drawTable(
    [
      { header: 'Block / Zone', frac: 0.13 },
      { header: 'Sets / Failure Mode', frac: 0.15 },
      { header: 'Apex / W / Area / Wt', frac: 0.15 },
      { header: 'Driving / Res (kN/m)', frac: 0.14 },
      { header: 'Support Breakdown & Anchor', frac: 0.17 },
      { header: 'Disp (B→A)', frac: 0.08 },
      { header: 'FoS (B)', frac: 0.09, align: 'center' },
      { header: 'FoS (A)', frac: 0.09, align: 'center' },
    ],
    result.demKeyBlocks.length > 0
      ? result.demKeyBlocks.map((b) => [
          `${b.label}\n${b.locationZone}`,
          `${b.controllingSets.join(' × ')}\n${b.failureMode}`,
          `Apex ${fmt(b.apexDepthMeters)}m | W=${fmt(b.perimeterWidthMeters)}m\nA=${fmt(b.areaM2)}m² | Wt=${fmt(b.weightKnPerM, 0)}kN/m`,
          `Drv=${fmt(b.drivingForceKn, 0)}\nRes B=${fmt(b.resistingForceBeforeKn, 0)} → A=${fmt(b.resistingForceAfterKn, 0)}`,
          `${formatBlockSupportBreakdown(b)}\nBolts:${b.boltsIntersectingCount} | Anchor:${b.anchorageBeyondPlasticZone ? 'OK' : 'SHORT'}`,
          `${fmt(b.dispBeforeMm)}→${fmt(b.dispAfterMm)}`,
          `${fmt(b.fosBefore)}\n${b.statusBefore}`,
          `${fmt(b.fosAfter)}\n${b.statusAfter}`,
        ])
      : [['—', 'No discrete multi-set wedges formed', '—', '—', '—', '—', '—', '—']],
    {
      fontSize: 7.7,
      rowColorFn: (ri, ci) => {
        const b = result.demKeyBlocks[ri];
        if (!b) return undefined;
        if (ci === 6) return b.fosBefore < 1.1 ? '#be123c' : b.fosBefore < 1.5 ? '#b45309' : '#047857';
        if (ci === 7) return b.fosAfter < 1.1 ? '#be123c' : b.fosAfter < 1.5 ? '#b45309' : '#047857';
        return undefined;
      },
    }
  );

  drawSectionTitle(`11. DEM Discrete Joint Planes Register (${result.demJointPlanes.length} Planes)`);
  drawTable(
    [
      { header: 'Plane / Panel', frac: 0.13 },
      { header: 'Dip / Dir', frac: 0.08 },
      { header: 'L / Apert', frac: 0.1 },
      { header: 'JRC / JCS', frac: 0.09 },
      { header: 'φj / cj', frac: 0.1 },
      { header: 'Kn / Ks', frac: 0.1 },
      { header: 'σn / τ', frac: 0.1 },
      { header: 'τf (B→A)', frac: 0.1 },
      { header: 'ΔApert / Slip', frac: 0.11 },
      { header: 'FoS (B→A)', frac: 0.09 },
    ],
    result.demJointPlanes.length > 0
      ? result.demJointPlanes.map((j) => [
          `${j.label}\n${j.panel}`,
          `${fmt(j.dipAmountDeg, 0)}°/${fmt(j.dipDirectionDeg, 0)}°`,
          `L=${fmt(j.lengthMeters)}m\na=${fmt(j.apertureMm, 1)}mm`,
          `${fmt(j.jrc, 1)}/${fmt(j.jcsMpa, 0)}MPa`,
          `φ=${fmt(j.frictionDeg, 1)}°\nc=${fmt(j.cohesionKpa, 0)}kPa`,
          `Kn=${fmt(j.knGpaM, 1)}\nKs=${fmt(j.ksGpaM, 1)}`,
          `σn=${fmt(j.normalStressMpa, 2)}\nτ=${fmt(j.shearStressMpa, 2)}`,
          `${fmt(j.shearStrengthBeforeMpa, 2)}→${fmt(j.shearStrengthAfterMpa, 2)}`,
          `Δa:${fmt(j.apertureChangeBeforeMm)}→${fmt(j.apertureChangeAfterMm)}\ns:${fmt(j.shearSlipBeforeMm)}→${fmt(j.shearSlipAfterMm)}`,
          `${fmt(j.jointFosBefore)}→${fmt(j.jointFosAfter)}`,
        ])
      : [['—', '—', '—', '—', '—', 'No discrete joint planes mapped', '—', '—', '—', '—']],
    { fontSize: 7.5 }
  );

  drawSectionTitle(`12. Critical & Cardinal 2D CST FEM Mesh Elements (${keyElems.length} of ${result.meshElements.length}; * = Yielded)`);
  drawTable(
    [
      { header: 'Location / Element', frac: 0.16 },
      { header: 'Lithology', frac: 0.14 },
      { header: 'r/R / θ', frac: 0.09 },
      { header: 'σ1 / σ3 (MPa)', frac: 0.13 },
      { header: 'σθ / σr (MPa)', frac: 0.13 },
      { header: 'τmax (MPa)', frac: 0.09 },
      { header: 'u (mm) / ε (%)', frac: 0.14 },
      { header: 'FoS (B→A)', frac: 0.12 },
    ],
    keyElems.length > 0
      ? keyElems.map(({ tag, el }) => [
          `${tag}\n(${el.id})`,
          el.lithologyName,
          `${fmt(el.radiusNorm, 2)} / ${fmt(el.sectorAngleDeg, 0)}°`,
          `σ1:${fmt(el.sigma1BeforeMpa)}→${fmt(el.sigma1AfterMpa)}\nσ3:${fmt(el.sigma3BeforeMpa)}→${fmt(el.sigma3AfterMpa)}`,
          `σθ:${fmt(el.sigmaThetaBeforeMpa)}→${fmt(el.sigmaThetaAfterMpa)}\nσr:${fmt(el.sigmaRadialBeforeMpa)}→${fmt(el.sigmaRadialAfterMpa)}`,
          `${fmt(el.tauMaxBeforeMpa)}→${fmt(el.tauMaxAfterMpa)}`,
          `u:${fmt(el.displacementBeforeMm)}→${fmt(el.displacementAfterMm)}\nε:${fmt(el.strainBeforePct, 3)}→${fmt(el.strainAfterPct, 3)}`,
          `${fmt(el.localFosBefore)}${el.isYieldedBefore ? '*' : ''} → ${fmt(el.localFosAfter)}${el.isYieldedAfter ? '*' : ''}`,
        ])
      : [['—', 'No mesh elements available', '—', '—', '—', '—', '—', '—']],
    {
      fontSize: 7.7,
      rowColorFn: (ri, ci) => {
        const item = keyElems[ri];
        if (!item || ci !== 7) return undefined;
        return item.el.localFosAfter < 1.1 ? '#be123c' : item.el.localFosAfter < 1.5 ? '#b45309' : '#047857';
      },
    }
  );

  drawSectionTitle(`13. Ground Reaction Curve (GRC) Coordinate Data Table (${result.grcCurve.length} Points)`);
  drawTable(
    [
      { header: 'Pt #', frac: 0.1, align: 'center' },
      { header: 'Support Pressure p_i (MPa)', frac: 0.22, align: 'right' },
      { header: 'Radial Disp u_r (mm)', frac: 0.23, align: 'right' },
      { header: 'Plastic Radius R_p (m)', frac: 0.23, align: 'right' },
      { header: 'Yield Depth d_p (m)', frac: 0.22, align: 'right' },
    ],
    (result.grcCurve || []).map((pt, i) => [
      String(i + 1),
      fmt(pt.supportPressureMpa, 3),
      fmt(pt.radialDisplacementMm, 2),
      fmt(pt.plasticRadiusMeters, 2),
      fmt(Math.max(0, pt.plasticRadiusMeters - result.equivalentRadiusM), 2),
    ]),
    { fontSize: 8.2 }
  );

  drawSectionTitle('14. Governing Methodology, Literature Citations & Engineering Limitations');
  drawTable(
    [
      { header: 'Model / Method', frac: 0.2 },
      { header: 'Formula Summary', frac: 0.26 },
      { header: 'Reference Citation', frac: 0.22 },
      { header: 'Limitation Note', frac: 0.32 },
    ],
    result.methodologyAndLimitations.map((m) => [
      m.title,
      m.formulaSummary,
      m.referenceCitation,
      m.limitationNote,
    ]),
    { fontSize: 8.1 }
  );

  drawSectionTitle('Engineer Review & Sign-Off');
  drawTable(
    [
      { header: 'Prepared By (Site Geologist / Eng.)', frac: 0.333 },
      { header: 'Checked By (Senior Geotech Eng.)', frac: 0.333 },
      { header: 'Approved By (Lead / Resident Eng.)', frac: 0.334 },
    ],
    [
      [
        'Name: __________________________\n\nSign: ______________  Date: _______',
        'Name: __________________________\n\nSign: ______________  Date: _______',
        'Name: __________________________\n\nSign: ______________  Date: _______',
      ],
    ],
    { fontSize: 9.0 }
  );

  const totalPages = pages.length;
  pages.forEach((pg, idx) => {
    const pctx = pg.getContext('2d')!;
    pctx.save();
    pctx.setTransform(DPI_SCALE, 0, 0, DPI_SCALE, 0, 0);
    pctx.strokeStyle = '#cbd5e1';
    pctx.lineWidth = 0.8;
    pctx.beginPath();
    pctx.moveTo(M, FOOTER_Y - 6);
    pctx.lineTo(W - M, FOOTER_Y - 6);
    pctx.stroke();
    pctx.fillStyle = '#475569';
    pctx.font = '9.5px Arial, sans-serif';
    pctx.textAlign = 'left';
    pctx.fillText(
      `ESWA GEOLOGICAL MAPPER — Complete A–Z FEM & DEM Report | ${result.projectName} | ${result.chainageLabel}`,
      M,
      FOOTER_Y + 6
    );
    pctx.textAlign = 'right';
    pctx.fillText(`Page ${idx + 1} of ${totalPages}`, W - M, FOOTER_Y + 6);
    pctx.restore();
  });

  const cleanChain = result.chainageLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  exportCanvasesAsPdfDocument(
    pages,
    `ESWA_FEM_DEM_Complete_Report_${cleanChain}.pdf`,
    'landscape',
    'A4'
  );
}
