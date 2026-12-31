import React from 'react';
import type { CompleteFemDemAnalysisResult, FemMeshElement2D } from '../engine/femDemAnalysisEngine';

interface FemDemCompleteReportModalBodyProps {
  result: CompleteFemDemAnalysisResult;
  activeMode: string;
}

const fmt = (val: number | null | undefined, d = 2, fb = 'N/A') =>
  val === null || val === undefined || !Number.isFinite(val) ? fb : val.toFixed(d);

function selectPreviewElements(result: CompleteFemDemAnalysisResult): { tag: string; el: FemMeshElement2D }[] {
  const elems = result.meshElements || [];
  if (elems.length === 0) return [];
  const picked = new Map<string, { tag: string; el: FemMeshElement2D }>();
  const add = (tag: string, el: FemMeshElement2D | undefined) => {
    if (el && !picked.has(el.id)) picked.set(el.id, { tag, el });
  };
  const near = [...elems].sort((a, b) => a.radiusNorm - b.radiusNorm).slice(0, Math.min(80, elems.length));
  const atAngle = (deg: number) =>
    [...near].sort((a, b) => {
      const da = Math.abs((((a.sectorAngleDeg - deg) % 360) + 540) % 360 - 180);
      const db = Math.abs((((b.sectorAngleDeg - deg) % 360) + 540) % 360 - 180);
      return da - db;
    })[0];
  add('Crown', atAngle(90));
  add('Right Wall', atAngle(0));
  add('Invert', atAngle(270));
  add('Left Wall', atAngle(180));
  [...elems].sort((a, b) => a.localFosBefore - b.localFosBefore).slice(0, 3).forEach((el, i) => add(`Min FoS(B) #${i + 1}`, el));
  [...elems].sort((a, b) => a.localFosAfter - b.localFosAfter).slice(0, 3).forEach((el, i) => add(`Min FoS(A) #${i + 1}`, el));
  [...elems].sort((a, b) => b.sigma1BeforeMpa - a.sigma1BeforeMpa).slice(0, 2).forEach((el, i) => add(`Peak σ1 #${i + 1}`, el));
  return Array.from(picked.values());
}

const SectionHeading: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100 border-l-4 border-sky-600 px-3 py-1.5 rounded-r">
    <h3 className="font-black uppercase text-[11px] tracking-wide text-slate-900">{title}</h3>
    {subtitle && <span className="font-mono text-[10px] text-slate-600">{subtitle}</span>}
  </div>
);

export const FemDemCompleteReportModalBody: React.FC<FemDemCompleteReportModalBodyProps> = ({
  result,
  activeMode,
}) => {
  const diag = result.detailedEngineeringReport;
  const basis = result.loggedReferenceBasis;
  const pre = result.prerequisites;
  const sup = result.supportBreakdown;
  const dm = result.domainMeta;
  const keyElems = selectPreviewElements(result);

  const passCount = diag.verificationChecks.filter((v) => v.status === 'PASS').length;
  const warnCount = diag.verificationChecks.filter((v) => v.status === 'WARN').length;
  const failCount = diag.verificationChecks.filter((v) => v.status === 'FAIL').length;

  return (
    <div className="space-y-4 text-[11px] text-slate-900">
      <div className="border-b-2 border-slate-900 pb-2.5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-black uppercase text-slate-900">
            ESWA GEOLOGICAL MAPPER — Complete A–Z FEM &amp; DEM Geotechnical Report
          </h2>
          <p className="text-[11px] text-slate-600 font-mono">
            Project: {result.projectName} | Location: {result.locationName} | Section:{' '}
            {result.chainageLabel} | {result.excavationShapeLabel}
          </p>
        </div>
        <div className="text-right font-mono text-[10.5px] text-slate-700 space-y-0.5">
          <div>
            Mode: <strong>{activeMode.toUpperCase()}</strong> | λ ={' '}
            <strong>{fmt(result.relaxationFactorLambda)}</strong>
          </div>
          <div>
            Q = <strong>{result.qValue ?? 'N/A'}</strong> ({result.qClass}) | RMR ={' '}
            <strong>{result.rmrValue ?? 'N/A'}</strong> | GSI ={' '}
            <strong>{result.gsiValue ?? 'N/A'}</strong>
          </div>
        </div>
      </div>

      <section className="space-y-2">
        <SectionHeading
          title="1. Context, Geometry, Solver Telemetry & Hoek–Brown Parameters"
          subtitle={`${dm?.nodeCount ?? 0} nodes · ${dm?.elementCount ?? 0} CST · ${dm?.dofCount ?? 0} DOFs`}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="p-2.5 rounded border border-slate-300 bg-white space-y-1 font-mono text-[10.5px]">
            <div className="font-sans font-black uppercase text-[10px] text-slate-500">Geometry &amp; Stress</div>
            <div>Span × H: <strong>{fmt(result.spanWidthM)} × {fmt(result.totalHeightM)} m</strong> (R_eq={fmt(result.equivalentRadiusM)} m)</div>
            <div>σv / σh: <strong>{fmt(result.inSituVerticalStressMpa, 3)} / {fmt(result.inSituHorizontalStressMpa, 3)} MPa</strong></div>
            <div>p0 / p_crit: <strong>{fmt(result.inSituHydrostaticStressMpa, 3)} / {fmt(result.criticalSupportPressureMpa, 3)} MPa</strong></div>
            <div>Water: {result.groundwaterSummary}</div>
          </div>
          <div className="p-2.5 rounded border border-slate-300 bg-white space-y-1 font-mono text-[10.5px]">
            <div className="font-sans font-black uppercase text-[10px] text-slate-500">Hoek–Brown &amp; Solver</div>
            <div>mb = <strong>{fmt(result.hoekBrownMb, 4)}</strong> | s = <strong>{fmt(result.hoekBrownS, 5)}</strong> | a = <strong>{fmt(result.hoekBrownA, 4)}</strong></div>
            <div>PCG Iterations: B=<strong>{dm?.pcgIterationsBefore ?? 0}</strong> | A=<strong>{dm?.pcgIterationsAfter ?? 0}</strong></div>
            <div>Max Bolt Force: <strong>{fmt(dm?.maxBoltAxialForceKn ?? 0, 1)} kN</strong></div>
            <div>Params: {result.overriddenParametersCount} ovr / {result.estimatedParametersCount} ref / {result.missingParametersCount} miss</div>
          </div>
          <div className="p-2.5 rounded border border-slate-300 bg-white space-y-1 font-mono text-[10.5px]">
            <div className="font-sans font-black uppercase text-[10px] text-slate-500">Status &amp; Active Support</div>
            <div>Before: <strong>{result.combinedInteraction.combinedStabilityStatusBefore}</strong></div>
            <div>After: <strong>{result.combinedInteraction.combinedStabilityStatusAfter}</strong></div>
            <div>Verify: <span className="text-emerald-700 font-bold">{passCount}P</span> / <span className="text-amber-700 font-bold">{warnCount}W</span> / <span className="text-rose-700 font-bold">{failCount}F</span></div>
            <div className="font-sans text-[10px] text-slate-700 truncate" title={sup.activeSystemsSummary.join(' + ')}>
              {sup.activeSystemsSummary.join(' + ') || 'Unreinforced (No Support)'}
            </div>
          </div>
        </div>

        {basis.lithologyShares.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-[10px]">
              <thead className="bg-slate-200">
                <tr>
                  <th className="border border-slate-300 px-2 py-1 text-left">Lithology Unit</th>
                  <th className="border border-slate-300 px-2 py-1 text-left">Family</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Share %</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">UCS (MPa)</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Ei (GPa)</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">mi</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">γ (kN/m³)</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">φ / JRC</th>
                </tr>
              </thead>
              <tbody>
                {basis.lithologyShares.map((s, idx) => (
                  <tr key={idx} className="even:bg-slate-50 font-mono">
                    <td className="border border-slate-300 px-2 py-1 font-sans font-bold">{s.rockName}</td>
                    <td className="border border-slate-300 px-2 py-1 font-sans">{s.rockFamily}{s.isFaultOrShearZone ? ' [FAULT]' : ''}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(s.weightPct, 1)}%</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(s.ucsMpa, 1)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(s.eiGpa, 2)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(s.mi, 1)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(s.unitWeightKnM3, 1)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(s.basicFrictionDeg, 1)}° / {fmt(s.defaultJrc, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5 font-mono text-[10px]">
          {[
            ['Classification', pre.hasClassification],
            ['Rock Strength / Litho', pre.hasRockStrengthOrLithology],
            ['Overburden Depth', pre.hasOverburden],
            ['DEM Discontinuities', pre.hasDiscontinuitiesForDem],
            ['Before Ready Gate', pre.isBeforeAnalysisReady],
            ['After Ready Gate', pre.isAfterAnalysisReady],
          ].map(([label, ok]) => (
            <div
              key={String(label)}
              className={`px-2 py-1 rounded border flex items-center justify-between ${
                ok
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              <span className="font-sans font-semibold">{label}</span>
              <span className="font-bold">{ok ? 'READY' : 'NO'}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <SectionHeading title="2. Before-Support vs. After-Support Comparison (Crown, Wall & Invert)" />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-[10px]">
            <thead className="bg-slate-200">
              <tr>
                <th className="border border-slate-300 px-2 py-1 text-left">Metric</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Before Support (p_i=0)</th>
                <th className="border border-slate-300 px-2 py-1 text-right">After Support (p_i={fmt(result.femAfter.internalSupportPressureMpa, 3)} MPa)</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Net Change</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {[
                ['Plastic Yield Depth d_p (R_p)', `${fmt(result.femBefore.plasticZoneDepthMeters)} m (${fmt(result.femBefore.plasticZoneRadiusMeters)}m)`, `${fmt(result.femAfter.plasticZoneDepthMeters)} m (${fmt(result.femAfter.plasticZoneRadiusMeters)}m)`, `${fmt(result.femAfter.plasticZoneDepthMeters - result.femBefore.plasticZoneDepthMeters)} m`],
                ['Crown Displacement u_crown', `${fmt(result.femBefore.crownDisplacementMm)} mm`, `${fmt(result.femAfter.crownDisplacementMm)} mm`, `${fmt(result.femAfter.crownDisplacementMm - result.femBefore.crownDisplacementMm)} mm`],
                ['Sidewall Disp u_wall (Conv %)', `${fmt(result.femBefore.sidewallDisplacementMm)} mm (${fmt(result.femBefore.tunnelConvergencePct)}%)`, `${fmt(result.femAfter.sidewallDisplacementMm)} mm (${fmt(result.femAfter.tunnelConvergencePct)}%)`, `${fmt(result.femAfter.sidewallDisplacementMm - result.femBefore.sidewallDisplacementMm)} mm`],
                ['Invert Heave u_invert', `${fmt(result.femBefore.invertHeaveMm)} mm`, `${fmt(result.femAfter.invertHeaveMm)} mm`, `${fmt(result.femAfter.invertHeaveMm - result.femBefore.invertHeaveMm)} mm`],
                ['Peak Displacement u_max', `${fmt(result.femBefore.maxDisplacementMm)} mm`, `${fmt(result.femAfter.maxDisplacementMm)} mm`, `${fmt(result.femAfter.maxDisplacementMm - result.femBefore.maxDisplacementMm)} mm`],
                ['Max Tangential Stress σ_θ,max', `${fmt(result.femBefore.maxTangentialStressMpa)} MPa`, `${fmt(result.femAfter.maxTangentialStressMpa)} MPa`, `${fmt(result.femAfter.maxTangentialStressMpa - result.femBefore.maxTangentialStressMpa)} MPa`],
                ['Max Shear Strain / Yielded %', `${fmt(result.femBefore.maxShearStrainPct, 3)}% / ${fmt(result.femBefore.yieldedElementsPct, 1)}%`, `${fmt(result.femAfter.maxShearStrainPct, 3)}% / ${fmt(result.femAfter.yieldedElementsPct, 1)}%`, `${fmt(result.femAfter.yieldedElementsPct - result.femBefore.yieldedElementsPct, 1)}%`],
                ['FEM Continuum FoS', `${fmt(result.femBefore.continuumFactorOfSafety)} (${result.femBefore.stabilityStatus})`, `${fmt(result.femAfter.continuumFactorOfSafety)} (${result.femAfter.stabilityStatus})`, `${fmt(result.femAfter.continuumFactorOfSafety - result.femBefore.continuumFactorOfSafety)}`],
                ['DEM Min Key-Block FoS', result.demKeyBlocks.length > 0 ? fmt(result.minBlockFosBefore) : 'N/A', result.demKeyBlocks.length > 0 ? fmt(result.minBlockFosAfter) : 'N/A', result.demKeyBlocks.length > 0 ? fmt(result.minBlockFosAfter - result.minBlockFosBefore) : '—'],
                ['DEM Max Opening / Slip', `${fmt(result.maxJointOpeningBeforeMm)} / ${fmt(result.maxJointSlipBeforeMm)} mm`, `${fmt(result.maxJointOpeningAfterMm)} / ${fmt(result.maxJointSlipAfterMm)} mm`, `${fmt(result.maxJointOpeningAfterMm - result.maxJointOpeningBeforeMm)} mm`],
              ].map(([m, b, a, d], i) => (
                <tr key={i} className="even:bg-slate-50">
                  <td className="border border-slate-300 px-2 py-1 font-sans font-bold">{m}</td>
                  <td className="border border-slate-300 px-2 py-1 text-right">{b}</td>
                  <td className="border border-slate-300 px-2 py-1 text-right font-bold">{a}</td>
                  <td className="border border-slate-300 px-2 py-1 text-right">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="list-disc pl-5 text-[10.5px] text-slate-700 space-y-0.5">
          {result.combinedInteraction.engineeringSynthesis.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <SectionHeading title="3. Input Parameter Calculation Ledger (Formulas & Substitutions)" />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-[10px]">
            <thead className="bg-slate-200">
              <tr>
                <th className="border border-slate-300 px-2 py-1 text-left">Step</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Logged Basis</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Formula &amp; Substitution</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Output</th>
              </tr>
            </thead>
            <tbody>
              {diag.inputDerivationSteps.map((s) => (
                <tr key={s.stepNumber} className="even:bg-slate-50 align-top">
                  <td className="border border-slate-300 px-2 py-1 font-bold">{s.stepNumber}. {s.title}</td>
                  <td className="border border-slate-300 px-2 py-1">{s.loggedBasis}</td>
                  <td className="border border-slate-300 px-2 py-1 font-mono text-[9.5px]">
                    <div><strong>F:</strong> {s.formula}</div>
                    <div className="text-slate-600"><strong>S:</strong> {s.substitutedCalc}</div>
                  </td>
                  <td className="border border-slate-300 px-2 py-1 font-mono font-bold text-[9.5px]">{s.outputSummary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <SectionHeading title={`4. Complete Geotechnical Parameter Register (${result.parameters.length} Parameters)`} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-[10px]">
            <thead className="bg-slate-200">
              <tr>
                <th className="border border-slate-300 px-2 py-1 text-left">Parameter</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Used / Ref</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Range</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Provenance</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Source, Formula &amp; Limits</th>
              </tr>
            </thead>
            <tbody>
              {result.parameters.map((p) => (
                <tr key={p.key} className="even:bg-slate-50 align-top">
                  <td className="border border-slate-300 px-2 py-1 font-bold">{p.label} ({p.symbol})</td>
                  <td className="border border-slate-300 px-2 py-1 text-right font-mono"><strong>{p.value} {p.unit}</strong><div className="text-[9px] text-slate-500">Ref: {p.defaultReferenceValue}</div></td>
                  <td className="border border-slate-300 px-2 py-1 font-mono text-[9.5px]">{p.applicableRange}</td>
                  <td className={`border border-slate-300 px-2 py-1 font-bold ${p.provenance === 'REFERENCE_ESTIMATED' ? 'text-amber-700' : p.provenance === 'MISSING_INPUT' ? 'text-rose-700' : p.provenance === 'ENGINEER_OVERRIDE' ? 'text-violet-700' : 'text-emerald-700'}`}>{p.provenanceBadge}</td>
                  <td className="border border-slate-300 px-2 py-1 text-[9.5px]">
                    <div><strong>Src:</strong> {p.referenceSource}</div>
                    {p.correlationFormula && <div className="font-mono text-sky-900">{p.correlationFormula}</div>}
                    <div className="text-slate-600">{p.applicabilityAndLimitation}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <SectionHeading title="5. Numerical Modeling Workflow (FEM + DEM + Staging)" />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-[10px]">
            <thead className="bg-slate-200">
              <tr>
                <th className="border border-slate-300 px-2 py-1 text-left">Stage</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Solver / Config</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Constitutive Law</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Outcome</th>
              </tr>
            </thead>
            <tbody>
              {diag.numericalModelingSteps.map((m, i) => (
                <tr key={i} className="even:bg-slate-50 align-top">
                  <td className="border border-slate-300 px-2 py-1 font-bold">{m.stageName}</td>
                  <td className="border border-slate-300 px-2 py-1"><strong>{m.solverMethod}</strong><div className="text-slate-600">{m.liveConfiguration}</div></td>
                  <td className="border border-slate-300 px-2 py-1">{m.mathematicalLaw}</td>
                  <td className="border border-slate-300 px-2 py-1 font-mono font-bold text-[9.5px]">{m.computedOutcome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <SectionHeading title="6. Support System Breakdown & Per-Support FEM / DEM Mechanics" />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-[10px]">
            <thead className="bg-slate-200">
              <tr>
                <th className="border border-slate-300 px-2 py-1 text-left">Support</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Spec</th>
                <th className="border border-slate-300 px-2 py-1 text-left">p / k / DEM</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Formula &amp; Action</th>
              </tr>
            </thead>
            <tbody>
              {diag.supportRelations.map((sr) => (
                <tr key={sr.key} className="even:bg-slate-50 align-top">
                  <td className="border border-slate-300 px-2 py-1 font-bold">{sr.name} <span className={sr.active ? 'text-emerald-700' : 'text-slate-500'}>[{sr.active ? 'ON' : 'OFF'}]</span></td>
                  <td className="border border-slate-300 px-2 py-1">{sr.specSummary}</td>
                  <td className="border border-slate-300 px-2 py-1 font-mono text-[9.5px]">p={sr.pressureLabel}<br/>k={sr.stiffnessLabel}<br/>DEM={sr.demContributionLabel}</td>
                  <td className="border border-slate-300 px-2 py-1 text-[9.5px]"><strong>F:</strong> {sr.calculationFormula}<br/><strong>FEM:</strong> {sr.femMechanism}<br/><strong>DEM:</strong> {sr.demMechanism}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <SectionHeading title={`7. Criticality Diagnosis (${diag.criticalityDiagnosis.overallStatus}) & Recommended Support`} />
        {diag.criticalityDiagnosis.reasons.map((r, i) => (
          <div key={i} className="p-2 rounded border border-slate-300 bg-slate-50 space-y-0.5">
            <div className={`font-black ${r.severity === 'CRITICAL' ? 'text-rose-700' : r.severity === 'MODERATE' ? 'text-amber-700' : 'text-emerald-700'}`}>[{r.severity}] {r.title}</div>
            <div className="font-mono text-[10px] text-sky-900">{r.calculatedFormula}</div>
            <div className="text-slate-700">{r.explanation}</div>
          </div>
        ))}
        {diag.recommendedSupport && (
          <div className="p-2.5 rounded border-2 border-emerald-400 bg-emerald-50 space-y-1.5">
            <div className="font-black uppercase text-emerald-950">
              Recommended Required Support Plan — FoS_FEM={fmt(diag.recommendedSupport.verifiedFemFos)}
              {diag.recommendedSupport.verifiedDemFos !== null ? ` | FoS_DEM=${fmt(diag.recommendedSupport.verifiedDemFos)}` : ''}
            </div>
            <div className="font-mono text-[10px] text-emerald-900">{diag.recommendedSupport.summaryLabel}</div>
            <div className="text-[10px] text-slate-700">{diag.recommendedSupport.verificationNote}</div>
            <table className="w-full border-collapse border border-emerald-300 text-[10px] bg-white">
              <thead className="bg-emerald-100">
                <tr>
                  <th className="border border-emerald-300 px-2 py-1 text-left">Element</th>
                  <th className="border border-emerald-300 px-2 py-1 text-left">Current</th>
                  <th className="border border-emerald-300 px-2 py-1 text-left">Recommended</th>
                  <th className="border border-emerald-300 px-2 py-1 text-left">Reason</th>
                </tr>
              </thead>
              <tbody>
                {diag.recommendedSupport.changesList.map((c, i) => (
                  <tr key={i}>
                    <td className="border border-emerald-300 px-2 py-1 font-bold">{c.element}</td>
                    <td className="border border-emerald-300 px-2 py-1 font-mono">{c.currentSpec}</td>
                    <td className="border border-emerald-300 px-2 py-1 font-mono font-bold text-emerald-700">{c.recommendedSpec}</td>
                    <td className="border border-emerald-300 px-2 py-1">{c.engineeringReason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <SectionHeading title={`8. Automated Verification Matrix (${passCount} PASS · ${warnCount} WARN · ${failCount} FAIL)`} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-[10px]">
            <thead className="bg-slate-200">
              <tr>
                <th className="border border-slate-300 px-2 py-1 text-left">Criterion</th>
                <th className="border border-slate-300 px-2 py-1 text-center">Result</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Measured</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Target &amp; Method</th>
              </tr>
            </thead>
            <tbody>
              {diag.verificationChecks.map((v) => (
                <tr key={v.id} className="even:bg-slate-50">
                  <td className="border border-slate-300 px-2 py-1 font-bold">{v.criterion}</td>
                  <td className={`border border-slate-300 px-2 py-1 text-center font-black ${v.status === 'PASS' ? 'text-emerald-700' : v.status === 'WARN' ? 'text-amber-700' : 'text-rose-700'}`}>{v.status}</td>
                  <td className="border border-slate-300 px-2 py-1 font-mono text-[9.5px]">{v.measuredValue}</td>
                  <td className="border border-slate-300 px-2 py-1 text-[9.5px]"><strong>{v.targetCriterion}</strong> — {v.verificationMethod}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <SectionHeading title={`9. DEM Key-Block & Wedge Breakdown (${result.demKeyBlocks.length} Wedges)`} />
        {result.demKeyBlocks.length === 0 ? (
          <div className="p-2 text-center text-slate-500 border border-slate-300 rounded">No multi-set discrete wedges formed.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-[9.5px]">
              <thead className="bg-slate-200">
                <tr>
                  <th className="border border-slate-300 px-2 py-1 text-left">Block</th>
                  <th className="border border-slate-300 px-2 py-1 text-left">Sets / Mode</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Apex / Wt</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Drv / Res (B→A)</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">FoS (B→A)</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {result.demKeyBlocks.map((b) => (
                  <tr key={b.id} className="even:bg-slate-50">
                    <td className="border border-slate-300 px-2 py-1 font-sans font-bold">{b.label} ({b.locationZone})</td>
                    <td className="border border-slate-300 px-2 py-1 font-sans">{b.controllingSets.join('×')} — {b.failureMode}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(b.apexDepthMeters)}m / {fmt(b.weightKnPerM, 0)} kN/m</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(b.drivingForceKn, 0)} / {fmt(b.resistingForceBeforeKn, 0)}→{fmt(b.resistingForceAfterKn, 0)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-bold">{fmt(b.fosBefore)} → {fmt(b.fosAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <SectionHeading title={`10. DEM Discrete Joint Planes Register (${result.demJointPlanes.length} Planes)`} />
        {result.demJointPlanes.length === 0 ? (
          <div className="p-2 text-center text-slate-500 border border-slate-300 rounded">No discrete joint planes mapped.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-[9.5px]">
              <thead className="bg-slate-200">
                <tr>
                  <th className="border border-slate-300 px-2 py-1 text-left">Plane</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Dip/Dir</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">JRC/JCS</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">σn / τ</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">ΔApert / Slip</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">FoS (B→A)</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {result.demJointPlanes.map((j) => (
                  <tr key={j.id} className="even:bg-slate-50">
                    <td className="border border-slate-300 px-2 py-1 font-sans font-bold">{j.label} ({j.panel})</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(j.dipAmountDeg, 0)}°/{fmt(j.dipDirectionDeg, 0)}°</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(j.jrc, 1)}/{fmt(j.jcsMpa, 0)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(j.normalStressMpa, 2)}/{fmt(j.shearStressMpa, 2)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(j.apertureChangeAfterMm)} / {fmt(j.shearSlipAfterMm)} mm</td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-bold">{fmt(j.jointFosBefore)} → {fmt(j.jointFosAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {keyElems.length > 0 && (
        <section className="space-y-2">
          <SectionHeading title={`11. Critical & Cardinal CST FEM Mesh Elements (${keyElems.length} of ${result.meshElements.length})`} />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-[9.5px]">
              <thead className="bg-slate-200">
                <tr>
                  <th className="border border-slate-300 px-2 py-1 text-left">Zone / Element</th>
                  <th className="border border-slate-300 px-2 py-1 text-left">Lithology</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">σ1 (B→A)</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">σθ (B→A)</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">u (mm)</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">FoS (B→A)</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {keyElems.map(({ tag, el }) => (
                  <tr key={el.id} className="even:bg-slate-50">
                    <td className="border border-slate-300 px-2 py-1 font-sans font-bold">{tag} ({el.id})</td>
                    <td className="border border-slate-300 px-2 py-1 font-sans">{el.lithologyName}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(el.sigma1BeforeMpa)}→{fmt(el.sigma1AfterMpa)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(el.sigmaThetaBeforeMpa)}→{fmt(el.sigmaThetaAfterMpa)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right">{fmt(el.displacementBeforeMm)}→{fmt(el.displacementAfterMm)}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-bold">{fmt(el.localFosBefore)}{el.isYieldedBefore ? '*' : ''} → {fmt(el.localFosAfter)}{el.isYieldedAfter ? '*' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="space-y-2">
        <SectionHeading
          title="12. Methodology, Literature Citations & Limitations"
          subtitle="Full GRC coordinates & Sign-Off block included in Word (.DOC) & PDF downloads"
        />
        <div className="space-y-1">
          {result.methodologyAndLimitations.map((m, i) => (
            <div key={i} className="p-2 rounded border border-slate-200 bg-slate-50 text-[10px]">
              <div className="font-bold text-slate-900">{m.title} — <span className="font-normal text-slate-600">{m.referenceCitation}</span></div>
              <div className="font-mono text-[9.5px] text-sky-900">{m.formulaSummary}</div>
              <div className="text-slate-600">{m.limitationNote}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
