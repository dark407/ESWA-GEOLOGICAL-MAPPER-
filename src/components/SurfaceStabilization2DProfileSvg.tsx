import React from 'react';
import {
  FieldExcavationRound,
  FieldSupportSystemConfig,
  FieldTunnelLocationItem,
} from '../engine/fieldMappingEngine';
import {
  MappingDomainType,
  SurfaceGeometryParameters,
} from '../engine/surfaceMappingEngine';

export interface SurfaceStabilization2DProfileSvgProps {
  id?: string;
  mappingDomain: MappingDomainType;
  location: FieldTunnelLocationItem;
  round: FieldExcavationRound;
  surfaceParams?: SurfaceGeometryParameters;
  support: FieldSupportSystemConfig;
  colorMode?: 'color' | 'bw';
  className?: string;
}

export const SurfaceStabilization2DProfileSvg: React.FC<SurfaceStabilization2DProfileSvgProps> = ({
  id,
  mappingDomain,
  location,
  round,
  surfaceParams,
  support,
  colorMode = 'color',
  className = 'w-full h-auto border border-slate-800 bg-white',
}) => {
  const isBw = colorMode === 'bw';
  const isBench = mappingDomain === 'BENCH';
  const isTrench = mappingDomain === 'TRENCH';
  const isRockSurface = mappingDomain === 'ROCK_SURFACE';

  const soilNailActive = Boolean(support.soilNailEnabled ?? support.rockBoltsEnabled);
  const shotcreteActive = Boolean(support.shotcreteEnabled);
  const meshActive = Boolean(support.wireMeshEnabled);
  const weepHolesActive = Boolean(support.weepHolesEnabled);
  const subDrainsActive = Boolean(support.subHorizontalDrainsEnabled);
  const crestDitchActive = Boolean(support.crestDrainDitchEnabled);

  const nailLengthM = support.soilNailLengthM || support.rockBoltLengthM || 4.5;
  const nailSpacingM = support.soilNailSpacingM || support.rockBoltInPlaneSpacingM || 1.5;
  const nailAngleDeg = support.soilNailAngleDeg || 15;
  const shotcreteMm = support.shotcreteCrownThicknessMm || support.shotcreteThicknessMm || 75;
  const shotcreteType = support.shotcreteType || 'SFRS';
  const plateLabel = support.spikePlateType?.split(' ')[0] || 'P33';
  const drainLenM = support.subHorizontalDrainsLengthM || 6.0;

  const colRockFill = isBw ? '#f8fafc' : '#e2e8f0';
  const colRockStroke = '#0f172a';
  const colHatch = isBw ? '#cbd5e1' : '#94a3b8';
  const colNail = isBw ? '#0f172a' : '#d97706';
  const colNailGrout = isBw ? '#94a3b8' : '#cbd5e1';
  const colShotcrete = isBw ? '#475569' : '#64748b';
  const colMesh = isBw ? '#0f172a' : '#059669';
  const colWater = isBw ? '#1e293b' : '#0284c7';
  const colAccent = isBw ? '#0f172a' : '#dc2626';

  // ============================================================================
  // 1. TRENCH EXCAVATION U-CUT & SHORING CROSS-SECTION (840 x 300)
  // ============================================================================
  if (isTrench) {
    const trenchDepthM = surfaceParams?.trenchDepthMeters ?? location.heightM ?? 3.0;
    const trenchWidthM = surfaceParams?.trenchWidthMeters ?? location.widthM ?? 2.5;
    const overburdenM = surfaceParams?.overburdenThicknessMeters ?? 0.5;
    const depthRatio = Math.max(0.45, Math.min(1.6, trenchDepthM / Math.max(1, trenchWidthM)));
    const trenchBoxW = Math.round(Math.max(180, Math.min(340, 290 / Math.sqrt(depthRatio))));
    const trenchBoxH = Math.round(Math.max(135, Math.min(190, 155 * Math.sqrt(depthRatio))));
    const leftX = Math.round((840 - trenchBoxW) / 2);
    const rightX = leftX + trenchBoxW;
    const topY = 54;
    const botY = topY + trenchBoxH;
    const overH = Math.min(34, Math.max(14, Math.round((overburdenM / Math.max(1, trenchDepthM)) * trenchBoxH)));

    return (
      <svg id={id} viewBox="0 0 840 300" className={className}>
        <rect x={0} y={0} width={840} height={300} fill="#ffffff" />

        {/* Surrounding Ground / Bedrock Section */}
        <path
          d={`M 30 ${topY} L ${leftX} ${topY} L ${leftX} ${botY} L ${rightX} ${botY} L ${rightX} ${topY} L 810 ${topY} L 810 288 L 30 288 Z`}
          fill={colRockFill}
          stroke={colRockStroke}
          strokeWidth={2.5}
        />

        {/* Overburden Top Layer */}
        <rect x={30} y={topY} width={leftX - 30} height={overH} fill={isBw ? '#e2e8f0' : '#fde68a'} fillOpacity={0.55} />
        <rect x={rightX} y={topY} width={810 - rightX} height={overH} fill={isBw ? '#e2e8f0' : '#fde68a'} fillOpacity={0.55} />
        <line x1={30} y1={topY + overH} x2={leftX} y2={topY + overH} stroke={colHatch} strokeWidth={1.2} strokeDasharray="5 3" />
        <line x1={rightX} y1={topY + overH} x2={810} y2={topY + overH} stroke={colHatch} strokeWidth={1.2} strokeDasharray="5 3" />

        {/* Steel Trench Shoring Shield Plates on Left & Right Walls */}
        <rect x={leftX + 5} y={topY + 8} width={10} height={trenchBoxH - 14} fill={colWater} stroke={colRockStroke} strokeWidth={1.2} />
        <rect x={rightX - 15} y={topY + 8} width={10} height={trenchBoxH - 14} fill={colWater} stroke={colRockStroke} strokeWidth={1.2} />

        {/* Hydraulic Cross Struts */}
        <line x1={leftX + 15} y1={topY + trenchBoxH * 0.28} x2={rightX - 15} y2={topY + trenchBoxH * 0.28} stroke={colAccent} strokeWidth={5.5} />
        <line x1={leftX + 15} y1={topY + trenchBoxH * 0.68} x2={rightX - 15} y2={topY + trenchBoxH * 0.68} stroke={colAccent} strokeWidth={5.5} />
        <circle cx={420} cy={topY + trenchBoxH * 0.28} r={6} fill={colNail} stroke={colRockStroke} strokeWidth={1.2} />
        <circle cx={420} cy={topY + trenchBoxH * 0.68} r={6} fill={colNail} stroke={colRockStroke} strokeWidth={1.2} />

        {/* Crushed Stone Bedding & Invert Sump */}
        <rect x={leftX + 2} y={botY - 12} width={trenchBoxW - 4} height={12} fill="#cbd5e1" stroke="#475569" strokeWidth={1} />
        <text x={420} y={botY - 3} fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
          100mm Bedding Layer
        </text>
        <rect x={rightX - 58} y={botY} width={44} height={24} fill={isBw ? '#e2e8f0' : '#38bdf8'} stroke={colWater} strokeWidth={1.5} />
        <text x={rightX - 36} y={botY + 15} fontSize="8" fontFamily="monospace" fontWeight="bold" fill={colWater} textAnchor="middle">
          Sump
        </text>

        {/* Dimensions */}
        <line x1={leftX} y1={36} x2={rightX} y2={36} stroke="#0f172a" strokeWidth={1.4} />
        <line x1={leftX} y1={30} x2={leftX} y2={42} stroke="#0f172a" strokeWidth={1.4} />
        <line x1={rightX} y1={30} x2={rightX} y2={42} stroke="#0f172a" strokeWidth={1.4} />
        <text x={420} y={29} fontSize="10" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
          Trench Width Wt = {trenchWidthM.toFixed(2)} m
        </text>

        <line x1={leftX - 24} y1={topY} x2={leftX - 24} y2={botY} stroke="#0f172a" strokeWidth={1.4} />
        <line x1={leftX - 30} y1={topY} x2={leftX - 18} y2={topY} stroke="#0f172a" strokeWidth={1.4} />
        <line x1={leftX - 30} y1={botY} x2={leftX - 18} y2={botY} stroke="#0f172a" strokeWidth={1.4} />
        <text
          x={leftX - 35}
          y={topY + trenchBoxH / 2}
          fontSize="10"
          fontFamily="monospace"
          fontWeight="bold"
          fill="#0f172a"
          textAnchor="middle"
          transform={`rotate(-90, ${leftX - 35}, ${topY + trenchBoxH / 2})`}
        >
          Depth Dt = {trenchDepthM.toFixed(2)} m
        </text>

        {/* Engineering Labels */}
        <text x={420} y={topY + trenchBoxH * 0.28 - 10} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colAccent} textAnchor="middle">
          Hydraulic Cross-Struts @ 2.0m c/c
        </text>
        <text x={420} y={topY + trenchBoxH * 0.68 - 10} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colWater} textAnchor="middle">
          {surfaceParams?.trenchShoringType || 'Steel Trench Safety Shield Plates'}
        </text>
        <text x={rightX + 18} y={topY + overH / 2 + 3} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill="#475569">
          Overburden ({overburdenM.toFixed(1)}m)
        </text>
        <text x={rightX + 18} y={topY + overH + 34} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill="#0f172a">
          Bedrock Sidewall ({round.rockType || 'Sound Rock'})
        </text>
      </svg>
    );
  }

  // ============================================================================
  // 2. ROCK SURFACE / OUTCROP EXPOSURE ELEVATION PROFILE (840 x 300)
  // ============================================================================
  if (isRockSurface) {
    const expW = surfaceParams?.rockExposureWidthMeters ?? location.widthM ?? 12.0;
    const expH = surfaceParams?.rockExposureHeightMeters ?? location.heightM ?? 6.0;
    const aspect = Math.max(0.8, Math.min(3.2, expW / Math.max(1, expH)));
    const boxW = Math.round(Math.min(580, Math.max(260, 220 * aspect)));
    const boxH = Math.round(Math.min(190, Math.max(130, boxW / aspect)));
    const bx = Math.round((840 - boxW) / 2);
    const by = Math.round((300 - boxH) / 2);

    return (
      <svg id={id} viewBox="0 0 840 300" className={className}>
        <rect x={0} y={0} width={840} height={300} fill="#ffffff" />

        {/* Outcrop Rock Mass Window */}
        <rect x={bx} y={by} width={boxW} height={boxH} fill={colRockFill} stroke={colRockStroke} strokeWidth={2.5} />

        {/* Wire Mesh Drapery Option */}
        {meshActive && (
          <rect
            x={bx + 4}
            y={by + 4}
            width={boxW - 8}
            height={boxH - 8}
            fill="none"
            stroke={colMesh}
            strokeWidth={2}
            strokeDasharray="6 4"
          />
        )}

        {/* Structural Joint Grid Lines inside Outcrop */}
        {[0.25, 0.5, 0.75].map((f, idx) => (
          <line
            key={`v-${idx}`}
            x1={bx + boxW * f}
            y1={by}
            x2={bx + boxW * f - 14}
            y2={by + boxH}
            stroke={colWater}
            strokeWidth={1.6}
            strokeDasharray="7 3"
          />
        ))}
        {[0.33, 0.67].map((f, idx) => (
          <line
            key={`h-${idx}`}
            x1={bx}
            y1={by + boxH * f}
            x2={bx + boxW}
            y2={by + boxH * f + 6}
            stroke={colNail}
            strokeWidth={1.6}
            strokeDasharray="7 3"
          />
        ))}

        {/* Spot Dowels / Anchors if enabled */}
        {soilNailActive &&
          [
            { fx: 0.25, fy: 0.35 },
            { fx: 0.5, fy: 0.5 },
            { fx: 0.75, fy: 0.35 },
            { fx: 0.38, fy: 0.72 },
            { fx: 0.62, fy: 0.72 },
          ].map((pt, i) => (
            <g key={`anchor-${i}`}>
              <circle cx={bx + boxW * pt.fx} cy={by + boxH * pt.fy} r={5.5} fill={colNail} stroke="#ffffff" strokeWidth={1.4} />
              <circle cx={bx + boxW * pt.fx} cy={by + boxH * pt.fy} r={9} fill="none" stroke={colRockStroke} strokeWidth={1} />
            </g>
          ))}

        {/* Dimensions */}
        <line x1={bx} y1={by - 16} x2={bx + boxW} y2={by - 16} stroke="#0f172a" strokeWidth={1.4} />
        <text x={420} y={by - 22} fontSize="10" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
          Outcrop Exposure Span Wr = {expW.toFixed(2)} m
        </text>
        <line x1={bx - 22} y1={by} x2={bx - 22} y2={by + boxH} stroke="#0f172a" strokeWidth={1.4} />
        <text
          x={bx - 34}
          y={by + boxH / 2}
          fontSize="10"
          fontFamily="monospace"
          fontWeight="bold"
          fill="#0f172a"
          textAnchor="middle"
          transform={`rotate(-90, ${bx - 34}, ${by + boxH / 2})`}
        >
          Height Hr = {expH.toFixed(2)} m
        </text>

        <text x={bx + 14} y={by + boxH * 0.28} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colWater}>
          Mapped Joint Fabric (J1)
        </text>
        <text x={bx + boxW - 14} y={by + boxH * 0.62} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colNail} textAnchor="end">
          Cross Jointing / Bedding (J2)
        </text>
        <text x={420} y={by + boxH + 22} fontSize="9.5" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
          Base Ground Exposure / Footprint ({round.rockMassStructuralType || 'Interlocked Bedrock'})
        </text>
      </svg>
    );
  }

  // ============================================================================
  // 3. QUARRY / OPEN-PIT BENCH STEPPED CROSS-SECTION (840 x 300)
  // ============================================================================
  if (isBench) {
    const benchH = surfaceParams?.benchHeightMeters ?? location.heightM ?? 10.0;
    const bermW = surfaceParams?.bermWidthMeters ?? 5.0;
    const faceBeta = Math.max(35, Math.min(89, surfaceParams?.faceDipAngleDeg ?? 70));
    const crestRl = surfaceParams?.crestElevationRl ?? 280.0;
    const toeRl = surfaceParams?.toeElevationRl ?? Number((crestRl - benchH).toFixed(1));
    const benchLabel = surfaceParams?.benchNumberLabel || location.name || 'Bench 1';

    // Geometry in 840x300 viewBox:
    // Upper crest horizontal -> Steep Active Bench Face -> Catch Berm horizontal -> Lower Bench step
    const crestY = 48;
    const toeY = 205;
    const faceDropPx = toeY - crestY; // 157px
    const betaRad = (faceBeta * Math.PI) / 180;
    const faceHorizPx = Math.round(Math.max(24, Math.min(130, faceDropPx / Math.tan(betaRad))));
    const crestX = 240;
    const toeX = crestX + faceHorizPx;
    const bermPx = Math.round(Math.max(115, Math.min(230, bermW * 26)));
    const lowerCrestX = toeX + bermPx;
    const lowerToeX = Math.min(790, lowerCrestX + Math.round(faceHorizPx * 0.65));
    const lowerToeY = 278;

    const nailLenPx = Math.min(125, Math.max(48, nailLengthM * 17));
    const nailRad = (nailAngleDeg * Math.PI) / 180;

    return (
      <svg id={id} viewBox="0 0 840 300" className={className}>
        <rect x={0} y={0} width={840} height={300} fill="#ffffff" />

        {/* Subtle Topographic Grid */}
        <g stroke="#f1f5f9" strokeWidth={1}>
          {[70, 120, 170, 220, 270].map((gy) => (
            <line key={gy} x1={20} y1={gy} x2={820} y2={gy} />
          ))}
        </g>

        {/* Stepped Quarry / Open-Pit Bench Mass Polygon */}
        <polygon
          points={`30,${crestY} ${crestX},${crestY} ${toeX},${toeY} ${lowerCrestX},${toeY} ${lowerToeX},${lowerToeY} 810,${lowerToeY} 810,292 30,292`}
          fill={colRockFill}
          stroke={colRockStroke}
          strokeWidth={2.5}
        />

        {/* Bench Rock Strata Hatch Lines */}
        <g stroke={colHatch} strokeWidth={1} strokeDasharray="5 4">
          <line x1={48} y1={90} x2={crestX + faceHorizPx * 0.25} y2={90} />
          <line x1={48} y1={135} x2={crestX + faceHorizPx * 0.55} y2={135} />
          <line x1={48} y1={180} x2={crestX + faceHorizPx * 0.85} y2={180} />
          <line x1={48} y1={242} x2={lowerCrestX + 25} y2={242} />
        </g>

        {/* Upper Bench Label & RL */}
        <text x={135} y={crestY - 12} fontSize="9.5" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
          UPPER BENCH CREST (RL {crestRl.toFixed(1)}m)
        </text>
        <text x={lowerCrestX + 75} y={lowerToeY - 12} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill="#475569" textAnchor="middle">
          LOWER BENCH STEP
        </text>

        {/* Crest Interceptor Ditch */}
        {crestDitchActive && (
          <g>
            <polygon
              points={`${crestX - 42},${crestY} ${crestX - 32},${crestY + 13} ${crestX - 22},${crestY}`}
              fill={isBw ? '#94a3b8' : '#38bdf8'}
              stroke={colWater}
              strokeWidth={1.5}
            />
            <text x={crestX - 32} y={crestY - 26} fontSize="8" fontFamily="monospace" fontWeight="bold" fill={colWater} textAnchor="middle">
              Bench Crest Ditch
            </text>
          </g>
        )}

        {/* Shotcrete Layer on Active Bench Face */}
        {shotcreteActive && (
          <g>
            <line
              x1={crestX + 2}
              y1={crestY}
              x2={toeX + 2}
              y2={toeY}
              stroke={colShotcrete}
              strokeWidth={Math.max(5, Math.min(12, shotcreteMm / 12))}
              strokeLinecap="round"
            />
            <text x={toeX + 36} y={crestY + 34} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill="#0f172a">
              {shotcreteType} Shotcrete ({shotcreteMm}mm)
            </text>
          </g>
        )}

        {/* Wire Mesh Drape on Active Bench Face */}
        {meshActive && (
          <g>
            <line
              x1={crestX + 7}
              y1={crestY - 2}
              x2={toeX + 7}
              y2={toeY + 2}
              stroke={colMesh}
              strokeWidth={2.2}
              strokeDasharray="6 3"
            />
            <circle cx={crestX + 7} cy={crestY - 2} r={3.5} fill={colMesh} stroke="#ffffff" strokeWidth={1} />
            <circle cx={toeX + 7} cy={toeY + 2} r={3.5} fill={colMesh} stroke="#ffffff" strokeWidth={1} />
            <text x={toeX + 36} y={crestY + 52} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colMesh}>
              {plateLabel} Wire Mesh Drape
            </text>
          </g>
        )}

        {/* Soil Nails / Bench Rock Anchors */}
        {soilNailActive &&
          [0.2, 0.45, 0.7, 0.9].map((t, idx) => {
            const px = crestX + t * faceHorizPx;
            const py = crestY + t * faceDropPx;
            const endX = px - Math.cos(nailRad) * nailLenPx;
            const endY = py + Math.sin(nailRad) * nailLenPx;
            return (
              <g key={`bench-nail-${idx}`}>
                <line x1={px} y1={py} x2={endX} y2={endY} stroke={colNailGrout} strokeWidth={6} strokeLinecap="round" />
                <line x1={px} y1={py} x2={endX} y2={endY} stroke={colNail} strokeWidth={2.2} />
                <circle cx={px} cy={py} r={4.5} fill={colNail} stroke="#ffffff" strokeWidth={1.2} />
                {idx === 1 && (
                  <text x={endX - 8} y={endY + 3} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colNail} textAnchor="end">
                    Bench Anchors L={nailLengthM}m @ {nailSpacingM}m (∠{nailAngleDeg}°)
                  </text>
                )}
              </g>
            );
          })}

        {/* Weep Holes */}
        {shotcreteActive && weepHolesActive && (
          <g>
            {[0.33, 0.62, 0.82].map((t, idx) => {
              const wx = crestX + t * faceHorizPx;
              const wy = crestY + t * faceDropPx;
              return (
                <g key={`bweep-${idx}`}>
                  <line x1={wx} y1={wy} x2={wx - 24} y2={wy - 3} stroke={colWater} strokeWidth={2.4} />
                  <circle cx={wx} cy={wy} r={2.5} fill={colWater} />
                </g>
              );
            })}
            <text x={toeX + 36} y={crestY + 70} fontSize="8" fontFamily="monospace" fontWeight="bold" fill={colWater}>
              Ø50mm Weep Holes @ {support.weepHolesSpacingM || 2.0}m
            </text>
          </g>
        )}

        {/* Sub-Horizontal Drain at Bench Toe */}
        {subDrainsActive && (
          <g>
            <line x1={toeX - 4} y1={toeY - 10} x2={toeX - 125} y2={toeY - 22} stroke={colWater} strokeWidth={3} strokeDasharray="6 3" />
            <circle cx={toeX - 4} cy={toeY - 10} r={4} fill={colWater} />
            <text x={toeX - 130} y={toeY - 26} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colWater} textAnchor="end">
              Toe Drain L={drainLenM}m (∠5° Up)
            </text>
          </g>
        )}

        {/* Safety Windrow Berm at Lower Bench Crest Edge */}
        <polygon
          points={`${lowerCrestX - 38},${toeY} ${lowerCrestX - 24},${toeY - 14} ${lowerCrestX - 10},${toeY}`}
          fill="#94a3b8"
          stroke="#334155"
          strokeWidth={1.3}
        />
        <text x={lowerCrestX - 24} y={toeY - 20} fontSize="7.5" fontFamily="monospace" fontWeight="bold" fill="#475569" textAnchor="middle">
          Toe Berm
        </text>

        {/* Horizontal Berm Width Dimension */}
        <line x1={toeX} y1={toeY - 36} x2={lowerCrestX} y2={toeY - 36} stroke="#0f172a" strokeWidth={1.3} />
        <line x1={toeX} y1={toeY - 42} x2={toeX} y2={toeY - 30} stroke="#0f172a" strokeWidth={1.3} />
        <line x1={lowerCrestX} y1={toeY - 42} x2={lowerCrestX} y2={toeY - 30} stroke="#0f172a" strokeWidth={1.3} />
        <text x={(toeX + lowerCrestX) / 2} y={toeY - 42} fontSize="9.5" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
          Catchment Berm W = {bermW.toFixed(1)}m
        </text>

        {/* Vertical Bench Height Dimension */}
        <line x1={crestX + faceHorizPx + 18} y1={crestY} x2={crestX + faceHorizPx + 18} y2={toeY} stroke="#0f172a" strokeWidth={1.2} />
        <line x1={crestX + faceHorizPx + 12} y1={crestY} x2={crestX + faceHorizPx + 24} y2={crestY} stroke="#0f172a" strokeWidth={1.2} />
        <line x1={crestX + faceHorizPx + 12} y1={toeY} x2={crestX + faceHorizPx + 24} y2={toeY} stroke="#0f172a" strokeWidth={1.2} />
        <text x={crestX + faceHorizPx + 28} y={(crestY + toeY) / 2 + 3} fontSize="9.5" fontFamily="monospace" fontWeight="bold" fill="#0f172a">
          Hb = {benchH.toFixed(1)}m (β={faceBeta}°)
        </text>

        {/* Bench Title & RL Callout */}
        <text x={toeX + 8} y={toeY + 18} fontSize="9" fontFamily="monospace" fontWeight="bold" fill="#0f172a">
          {benchLabel} Toe RL {toeRl.toFixed(1)}m
        </text>
      </svg>
    );
  }

  // ============================================================================
  // 4. CUT SLOPE STABILIZATION CROSS-SECTION (840 x 300)
  // ============================================================================
  const slopeH = surfaceParams?.slopeHeightMeters ?? location.heightM ?? 15.0;
  const bermW = surfaceParams?.bermWidthMeters ?? 4.0;
  const slopeBeta = Math.max(25, Math.min(85, surfaceParams?.faceDipAngleDeg ?? 60));
  const crestRl = surfaceParams?.crestElevationRl ?? 280.0;
  const toeRl = surfaceParams?.toeElevationRl ?? Number((crestRl - slopeH).toFixed(1));

  const sCrestX = 230;
  const sCrestY = 44;
  const sToeY = 236;
  const sDropPx = sToeY - sCrestY; // 192px
  const sHorizPx = Math.round(Math.max(70, Math.min(240, sDropPx / Math.tan((slopeBeta * Math.PI) / 180))));
  const sToeX = sCrestX + sHorizPx;
  const nailLenPx = Math.min(125, Math.max(48, nailLengthM * 16));
  const nailRad = (nailAngleDeg * Math.PI) / 180;

  return (
    <svg id={id} viewBox="0 0 840 300" className={className}>
      <rect x={0} y={0} width={840} height={300} fill="#ffffff" />

      {/* Natural / Cut Slope Ground Cross-Section */}
      <polygon
        points={`30,${sCrestY} ${sCrestX},${sCrestY} ${sToeX},${sToeY} 810,${sToeY} 810,290 30,290`}
        fill={colRockFill}
        stroke={colRockStroke}
        strokeWidth={2.5}
      />

      {/* Bedrock Hatch Lines */}
      <g stroke={colHatch} strokeWidth={1} strokeDasharray="4 4">
        <line x1={48} y1={84} x2={sCrestX + sHorizPx * 0.2} y2={84} />
        <line x1={48} y1={130} x2={sCrestX + sHorizPx * 0.45} y2={130} />
        <line x1={48} y1={176} x2={sCrestX + sHorizPx * 0.7} y2={176} />
        <line x1={48} y1={220} x2={sCrestX + sHorizPx * 0.92} y2={220} />
      </g>

      {/* Crest Interceptor Ditch */}
      {crestDitchActive && (
        <g>
          <polygon
            points={`${sCrestX - 42},${sCrestY} ${sCrestX - 32},${sCrestY + 14} ${sCrestX - 22},${sCrestY}`}
            fill={isBw ? '#94a3b8' : '#38bdf8'}
            stroke={colWater}
            strokeWidth={1.5}
          />
          <text x={sCrestX - 32} y={sCrestY - 12} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colWater} textAnchor="middle">
            Crest Ditch
          </text>
        </g>
      )}

      {/* Toe Ritchie Catchment Berm */}
      <g>
        <polygon
          points={`${sToeX},${sToeY} ${sToeX + 55},${sToeY} ${sToeX + 75},${sToeY + 11} ${sToeX + 105},${sToeY}`}
          fill="#cbd5e1"
          stroke="#475569"
          strokeWidth={1.5}
        />
        <text x={sToeX + 115} y={sToeY + 22} fontSize="9" fontFamily="monospace" fontWeight="bold" fill="#0f172a">
          Catchment Berm W={bermW.toFixed(1)}m
        </text>
      </g>

      {/* Shotcrete Layer */}
      {shotcreteActive && (
        <g>
          <line
            x1={sCrestX + 2}
            y1={sCrestY}
            x2={sToeX + 2}
            y2={sToeY}
            stroke={colShotcrete}
            strokeWidth={Math.max(5, Math.min(12, shotcreteMm / 12))}
            strokeLinecap="round"
          />
          <text x={sCrestX + sHorizPx * 0.45 + 32} y={sCrestY + 62} fontSize="9" fontFamily="monospace" fontWeight="bold" fill="#0f172a">
            {shotcreteType} Shotcrete ({shotcreteMm}mm)
          </text>
        </g>
      )}

      {/* Wire Mesh Drape */}
      {meshActive && (
        <g>
          <line
            x1={sCrestX + 8}
            y1={sCrestY - 2}
            x2={sToeX + 8}
            y2={sToeY + 2}
            stroke={colMesh}
            strokeWidth={2.2}
            strokeDasharray="6 3"
          />
          <circle cx={sCrestX + 8} cy={sCrestY - 2} r={3.5} fill={colMesh} stroke="#ffffff" strokeWidth={1} />
          <circle cx={sToeX + 8} cy={sToeY + 2} r={3.5} fill={colMesh} stroke="#ffffff" strokeWidth={1} />
          <text x={sCrestX + sHorizPx * 0.45 + 32} y={sCrestY + 82} fontSize="9" fontFamily="monospace" fontWeight="bold" fill={colMesh}>
            {plateLabel} Wire Mesh Drape
          </text>
        </g>
      )}

      {/* Soil Nails / Rock Anchors */}
      {soilNailActive &&
        [0.2, 0.42, 0.64, 0.85].map((t, idx) => {
          const px = sCrestX + t * sHorizPx;
          const py = sCrestY + t * sDropPx;
          const endX = px - Math.cos(nailRad) * nailLenPx;
          const endY = py + Math.sin(nailRad) * nailLenPx;
          return (
            <g key={`slope-nail-${idx}`}>
              <line x1={px} y1={py} x2={endX} y2={endY} stroke={colNailGrout} strokeWidth={6} strokeLinecap="round" />
              <line x1={px} y1={py} x2={endX} y2={endY} stroke={colNail} strokeWidth={2.2} />
              <circle cx={px} cy={py} r={4.5} fill={colNail} stroke="#ffffff" strokeWidth={1.2} />
              {idx === 1 && (
                <text x={endX - 8} y={endY + 3} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colNail} textAnchor="end">
                  Soil Nails L={nailLengthM}m @ {nailSpacingM}m (∠{nailAngleDeg}°)
                </text>
              )}
            </g>
          );
        })}

      {/* Weep Holes */}
      {shotcreteActive && weepHolesActive && (
        <g>
          {[0.31, 0.53, 0.75].map((t, idx) => {
            const wx = sCrestX + t * sHorizPx;
            const wy = sCrestY + t * sDropPx;
            return (
              <g key={`sweep-${idx}`}>
                <line x1={wx} y1={wy} x2={wx - 24} y2={wy - 3} stroke={colWater} strokeWidth={2.4} />
                <circle cx={wx} cy={wy} r={2.5} fill={colWater} />
              </g>
            );
          })}
          <text x={sCrestX + sHorizPx * 0.45 + 32} y={sCrestY + 102} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colWater}>
            Ø50mm Weep Holes @ {support.weepHolesSpacingM || 2.0}m
          </text>
        </g>
      )}

      {/* Sub-Horizontal Drains */}
      {subDrainsActive && (
        <g>
          <line x1={sToeX - 6} y1={sToeY - 12} x2={sToeX - 135} y2={sToeY - 24} stroke={colWater} strokeWidth={3} strokeDasharray="6 3" />
          <circle cx={sToeX - 6} cy={sToeY - 12} r={4} fill={colWater} />
          <text x={sToeX - 140} y={sToeY - 28} fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill={colWater} textAnchor="end">
            Sub-Horizontal Drain L={drainLenM}m (∠5° Up)
          </text>
        </g>
      )}

      {/* Labels */}
      <text x={115} y={sCrestY - 12} fontSize="9.5" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
        Slope Crest RL {crestRl.toFixed(1)}m
      </text>
      <text x={sToeX + 8} y={sToeY + 22} fontSize="9.5" fontFamily="monospace" fontWeight="bold" fill="#0f172a">
        Toe RL {toeRl.toFixed(1)}m (H={slopeH.toFixed(1)}m • β={slopeBeta}°)
      </text>
    </svg>
  );
};
