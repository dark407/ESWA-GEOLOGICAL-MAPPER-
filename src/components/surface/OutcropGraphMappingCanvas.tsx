import React, { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import {
  Compass,
  Crosshair,
  Maximize2,
  Minimize2,
  MousePointer,
  Move,
  RotateCcw,
  Scissors,
  Spline,
  Tag,
  Trash2,
  ZoomIn,
  ZoomOut,
  Check,
  X,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import {
  calculateRealWorldPerimeter,
  calculateRealWorldPolygonArea,
  OutcropBoundary,
  OutcropBoundaryPoint,
  OutcropGraphMapDataset,
  OutcropLithologyUnit,
  OutcropScaleConfig,
  OutcropStructuralSymbol,
  OutcropStructureType,
} from '../../engine/outcropGraphMappingEngine';

export type OutcropCanvasTool =
  | 'select'
  | 'boundary'
  | 'lithology'
  | 'bedding'
  | 'inverted_bedding'
  | 'gneissic_banding'
  | 'thrust_fault'
  | 'fault'
  | 'dyke'
  | 'eraser';

interface OutcropGraphMappingCanvasProps {
  dataset: OutcropGraphMapDataset;
  activeTool: OutcropCanvasTool;
  onChangeTool: (tool: OutcropCanvasTool) => void;
  activeLithologyUnit: OutcropLithologyUnit | null;
  onUpdateBoundary: (bnd: OutcropBoundary) => void;
  onUpdateLithologies: (units: OutcropLithologyUnit[]) => void;
  onUpdateStructures: (structs: OutcropStructuralSymbol[]) => void;
  snapToGrid: boolean;
  onToggleSnapToGrid: () => void;
}

export const OutcropGraphMappingCanvas: React.FC<OutcropGraphMappingCanvasProps> = ({
  dataset,
  activeTool,
  onChangeTool,
  activeLithologyUnit,
  onUpdateBoundary,
  onUpdateLithologies,
  onUpdateStructures,
  snapToGrid,
  onToggleSnapToGrid,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { scaleConfig, boundary, lithologies, structures, titleBlock } = dataset;

  // Visual zoom and pan
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // In-progress drawing
  const [mouseGridPos, setMouseGridPos] = useState<OutcropBoundaryPoint>({ x: 0, y: 0 });
  const [activePolyPoints, setActivePolyPoints] = useState<OutcropBoundaryPoint[]>([]);

  // Structure placement modal/popover
  const [pendingStructurePos, setPendingStructurePos] = useState<OutcropBoundaryPoint | null>(null);
  const [structureStrike, setStructureStrike] = useState(45);
  const [structureDip, setStructureDip] = useState(25);
  const [structureLabel, setStructureLabel] = useState('');
  const [thrustHangingWall, setThrustHangingWall] = useState<'left' | 'right'>('left');

  // Base dimensions: 1 major cm square = 44px on screen
  const baseCellPx = 44;
  const cellPx = baseCellPx * zoom;
  const canvasWidth = scaleConfig.totalGridColumns * cellPx;
  const canvasHeight = scaleConfig.totalGridRows * cellPx;

  // Convert client pointer event to normalized grid coordinates (0 to totalGridColumns, 0 to totalGridRows)
  const getGridCoordinates = useCallback(
    (e: React.MouseEvent<SVGSVGElement>): OutcropBoundaryPoint => {
      if (!svgRef.current) return { x: 0, y: 0 };
      const rect = svgRef.current.getBoundingClientRect();
      const rawX = (e.clientX - rect.left) / cellPx;
      const rawY = (e.clientY - rect.top) / cellPx;

      if (!snapToGrid) {
        return {
          x: Math.max(0, Math.min(scaleConfig.totalGridColumns, parseFloat(rawX.toFixed(2)))),
          y: Math.max(0, Math.min(scaleConfig.totalGridRows, parseFloat(rawY.toFixed(2)))),
        };
      }

      // Snap to nearest 0.5 or 0.25 grid unit (representing half cm or quarter cm)
      const snapInterval = 0.5;
      const snappedX = Math.round(rawX / snapInterval) * snapInterval;
      const snappedY = Math.round(rawY / snapInterval) * snapInterval;

      return {
        x: Math.max(0, Math.min(scaleConfig.totalGridColumns, snappedX)),
        y: Math.max(0, Math.min(scaleConfig.totalGridRows, snappedY)),
      };
    },
    [cellPx, scaleConfig.totalGridColumns, scaleConfig.totalGridRows, snapToGrid]
  );

  const handleMouseMove = (e: React.MouseEvent<any>) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
      return;
    }
    const coords = getGridCoordinates(e);
    setMouseGridPos(coords);
  };

  const handleMouseDown = (e: React.MouseEvent<any>) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      // Middle click or Alt+click pans
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  // Canvas Click Handlers for active tool
  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isPanning) return;
    const pt = getGridCoordinates(e);

    // 1. BOUNDARY TOOL
    if (activeTool === 'boundary') {
      const existing = boundary.points || [];
      // If clicking near first point and have >= 3 points, close boundary
      if (existing.length >= 3) {
        const first = existing[0];
        const dist = Math.hypot(first.x - pt.x, first.y - pt.y);
        if (dist < 0.6) {
          // Close boundary
          handleCloseBoundary();
          return;
        }
      }

      const nextPoints = [...existing, pt];
      const area = calculateRealWorldPolygonArea(nextPoints, scaleConfig.metersPerCentimeter);
      const perim = calculateRealWorldPerimeter(nextPoints, scaleConfig.metersPerCentimeter);
      onUpdateBoundary({
        ...boundary,
        points: nextPoints,
        isClosed: false,
        calculatedAreaM2: area,
        calculatedPerimeterM: perim,
      });
      return;
    }

    // 2. LITHOLOGY FORMATION POLYGON TOOL
    if (activeTool === 'lithology') {
      if (!activeLithologyUnit) return;
      const existing = activePolyPoints;
      if (existing.length >= 3) {
        const first = existing[0];
        const dist = Math.hypot(first.x - pt.x, first.y - pt.y);
        if (dist < 0.6) {
          // Commit lithology polygon
          const updatedUnit: OutcropLithologyUnit = {
            ...activeLithologyUnit,
            polygon: existing,
          };
          const nextList = lithologies.some((l) => l.id === activeLithologyUnit.id)
            ? lithologies.map((l) => (l.id === activeLithologyUnit.id ? updatedUnit : l))
            : [...lithologies, updatedUnit];
          onUpdateLithologies(nextList);
          setActivePolyPoints([]);
          return;
        }
      }
      setActivePolyPoints([...existing, pt]);
      return;
    }

    // 3. STRUCTURAL GEOLOGY SYMBOLS (Bedding, Inverted Bedding, Gneissic Banding)
    if (
      activeTool === 'bedding' ||
      activeTool === 'inverted_bedding' ||
      activeTool === 'gneissic_banding'
    ) {
      setPendingStructurePos(pt);
      setStructureStrike(Math.floor(Math.random() * 120 + 20));
      setStructureDip(Math.floor(Math.random() * 45 + 10));
      setStructureLabel('');
      return;
    }

    // 4. THRUST FAULT OR OTHER FAULT (Line placement)
    if (activeTool === 'thrust_fault' || activeTool === 'fault' || activeTool === 'dyke') {
      const existing = activePolyPoints;
      if (existing.length >= 2) {
        const last = existing[existing.length - 1];
        const dist = Math.hypot(last.x - pt.x, last.y - pt.y);
        if (dist < 0.4) {
          // Double-click or click on last point finishes line
          const newStruct: OutcropStructuralSymbol = {
            id: `struct-${Date.now()}`,
            type: activeTool as OutcropStructureType,
            x: existing[0].x,
            y: existing[0].y,
            strikeDeg: 45,
            dipDeg: 35,
            label:
              activeTool === 'thrust_fault'
                ? 'Thrust Fault'
                : activeTool === 'dyke'
                ? 'Meta-Dolerite Dyke'
                : 'Fault Trace',
            linePoints: existing,
            hangingWallSide: thrustHangingWall,
            dykeWidthMeters: activeTool === 'dyke' ? 15 : undefined,
          };
          onUpdateStructures([...structures, newStruct]);
          setActivePolyPoints([]);
          return;
        }
      }
      setActivePolyPoints([...existing, pt]);
      return;
    }

    // 5. ERASER TOOL
    if (activeTool === 'eraser') {
      // Find nearest symbol within click range
      const symbolIdx = structures.findIndex(
        (s) => Math.hypot(s.x - pt.x, s.y - pt.y) < 0.8
      );
      if (symbolIdx >= 0) {
        const next = [...structures];
        next.splice(symbolIdx, 1);
        onUpdateStructures(next);
        return;
      }

      // Check boundary vertices
      const bndVertexIdx = boundary.points.findIndex(
        (p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 0.8
      );
      if (bndVertexIdx >= 0) {
        const nextPts = boundary.points.filter((_, idx) => idx !== bndVertexIdx);
        onUpdateBoundary({
          ...boundary,
          points: nextPts,
          isClosed: nextPts.length >= 3 ? boundary.isClosed : false,
          calculatedAreaM2: calculateRealWorldPolygonArea(nextPts, scaleConfig.metersPerCentimeter),
          calculatedPerimeterM: calculateRealWorldPerimeter(nextPts, scaleConfig.metersPerCentimeter),
        });
      }
    }
  };

  // Finalize Pending Structure Symbol
  const handleSavePendingStructure = () => {
    if (!pendingStructurePos) return;
    const formattedLabel =
      structureLabel.trim() ||
      `${String(structureStrike).padStart(3, '0')} / ${String(structureDip).padStart(2, '0')}`;

    const newSym: OutcropStructuralSymbol = {
      id: `sym-${Date.now()}`,
      type: (activeTool === 'select' ? 'bedding' : activeTool) as OutcropStructureType,
      x: pendingStructurePos.x,
      y: pendingStructurePos.y,
      strikeDeg: structureStrike,
      dipDeg: structureDip,
      label: formattedLabel,
    };

    onUpdateStructures([...structures, newSym]);
    setPendingStructurePos(null);
  };

  // Close boundary explicitly
  const handleCloseBoundary = () => {
    if (boundary.points.length < 3) return;
    const area = calculateRealWorldPolygonArea(boundary.points, scaleConfig.metersPerCentimeter);
    const perim = calculateRealWorldPerimeter(boundary.points, scaleConfig.metersPerCentimeter);
    onUpdateBoundary({
      ...boundary,
      isClosed: true,
      calculatedAreaM2: area,
      calculatedPerimeterM: perim,
    });
  };

  const handleClearBoundary = () => {
    onUpdateBoundary({
      ...boundary,
      points: [],
      isClosed: false,
      calculatedAreaM2: 0,
      calculatedPerimeterM: 0,
    });
    setActivePolyPoints([]);
  };

  // Graphic Scale Bar Calculation
  // 1 cm = scaleConfig.metersPerCentimeter meters
  // If metersPerCentimeter = 100m, 1 km = 10 cm = 10 * cellPx
  const scaleBarKm = scaleConfig.metersPerCentimeter >= 50 ? 1 : 0.1;
  const scaleBarMeters = scaleBarKm * 1000;
  const scaleBarLengthGridUnits = scaleBarMeters / scaleConfig.metersPerCentimeter;
  const scaleBarLengthPx = scaleBarLengthGridUnits * cellPx;

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full w-full bg-[#FAFAF9] overflow-hidden select-none flex flex-col"
    >
      {/* Top Floating Cartographic Toolbar */}
      <div className="absolute top-3 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left: Cam Loch Title & Scale Indicator */}
        <div className="pointer-events-auto flex items-center gap-3 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-stone-300 shadow-md">
          <div className="text-left">
            <h1 className="font-serif italic text-sm sm:text-base font-bold text-stone-900 tracking-tight">
              {titleBlock.mappingName || 'Cam Loch Geological Map'}
            </h1>
            <p className="text-[10.5px] font-mono text-stone-500 font-semibold">
              Scale: 1 cm = {scaleConfig.metersPerCentimeter} m (1:{(scaleConfig.metersPerCentimeter * 100).toLocaleString()})
            </p>
          </div>

          <div className="h-6 w-px bg-stone-300 mx-1" />

          {/* Scale Controller Quick Stepper */}
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
            <span className="text-[10px] text-stone-500 uppercase">Grid:</span>
            <span className="px-2 py-0.5 rounded bg-stone-100 border border-stone-300 text-stone-800">
              {scaleConfig.metersPerCentimeter} m / box
            </span>
          </div>
        </div>

        {/* Center / Right: Interactive Canvas Tool Palette */}
        <div className="pointer-events-auto flex items-center gap-1 p-1 bg-slate-900/95 backdrop-blur-md rounded-xl border border-slate-700 shadow-lg text-slate-100">
          <button
            type="button"
            onClick={() => onChangeTool('select')}
            className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              activeTool === 'select'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
            title="Select & Inspect Features"
          >
            <MousePointer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Select</span>
          </button>

          {/* BOUNDARY TOOL (Highlighted) */}
          <button
            type="button"
            onClick={() => onChangeTool('boundary')}
            className={`p-1.5 px-2.5 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
              activeTool === 'boundary'
                ? 'bg-purple-600 text-white shadow-md ring-2 ring-purple-400'
                : 'text-purple-300 hover:bg-slate-800 bg-purple-950/40 border border-purple-500/40'
            }`}
            title="Boundary Tool: Click to place mapping perimeter vertices, click start point or 'Close Boundary' to finish"
          >
            <Spline className="w-3.5 h-3.5" />
            <span>Boundary</span>
          </button>

          {/* Lithology Polygon Tool */}
          <button
            type="button"
            onClick={() => onChangeTool('lithology')}
            className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              activeTool === 'lithology'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
            title="Lithology Contact Tool: Click polygon vertices to map rock formations"
          >
            <span
              className="w-3 h-3 rounded-xs border border-white/40"
              style={{ backgroundColor: activeLithologyUnit?.color || '#BBF7D0' }}
            />
            <span className="hidden md:inline">Lithology</span>
          </button>

          {/* Bedding Structural Symbol */}
          <button
            type="button"
            onClick={() => onChangeTool('bedding')}
            className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              activeTool === 'bedding'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
            title="Bedding Strike & Dip Symbol"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Bedding</span>
          </button>

          {/* Thrust Fault Tool */}
          <button
            type="button"
            onClick={() => onChangeTool('thrust_fault')}
            className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              activeTool === 'thrust_fault'
                ? 'bg-red-600 text-white shadow-xs'
                : 'text-red-300 hover:bg-slate-800'
            }`}
            title="Thrust Fault Line with Hanging-Wall Teeth"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Thrust</span>
          </button>

          {/* Meta-Dolerite Dyke Tool */}
          <button
            type="button"
            onClick={() => onChangeTool('dyke')}
            className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              activeTool === 'dyke'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-emerald-300 hover:bg-slate-800'
            }`}
            title="Meta-Dolerite Dyke Trace"
          >
            <span className="w-3 h-1.5 bg-emerald-500 rounded-xs" />
            <span className="hidden lg:inline">Dyke</span>
          </button>

          {/* Eraser */}
          <button
            type="button"
            onClick={() => onChangeTool('eraser')}
            className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              activeTool === 'eraser'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-400 hover:bg-slate-800'
            }`}
            title="Eraser: Click on vertices, symbols or contacts to remove"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-5 w-px bg-slate-700 mx-0.5" />

          {/* Snap-to-Grid Toggle */}
          <button
            type="button"
            onClick={onToggleSnapToGrid}
            className={`px-2 py-1 rounded-md text-[10.5px] font-mono font-bold cursor-pointer transition-colors ${
              snapToGrid ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-400' : 'text-slate-400 hover:text-white'
            }`}
            title="Snap drawing vertices to millimeter/centimeter graph intersections"
          >
            Snap: {snapToGrid ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Right: Zoom & Boundary Actions */}
        <div className="pointer-events-auto flex items-center gap-1.5 bg-white/95 backdrop-blur-md p-1 rounded-xl border border-stone-300 shadow-md">
          {activeTool === 'boundary' && !boundary.isClosed && boundary.points.length >= 3 && (
            <button
              type="button"
              onClick={handleCloseBoundary}
              className="px-2.5 py-1 rounded-lg text-xs font-black bg-purple-600 hover:bg-purple-500 text-white shadow-sm flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Close Boundary</span>
            </button>
          )}

          {boundary.points.length > 0 && (
            <button
              type="button"
              onClick={handleClearBoundary}
              className="px-2 py-1 rounded-lg text-[11px] font-bold text-stone-600 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
              title="Reset Boundary Polygon"
            >
              Clear Boundary
            </button>
          )}

          <div className="flex items-center gap-0.5 bg-stone-100 rounded-lg p-0.5 border border-stone-200">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
              className="p-1 hover:bg-stone-200 text-stone-700 rounded cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1 text-[10.5px] font-mono font-bold text-stone-600 w-9 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
              className="p-1 hover:bg-stone-200 text-stone-700 rounded cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Graph Canvas Area */}
      <div
        className="flex-1 w-full h-full overflow-hidden cursor-crosshair relative"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        <div
          className="absolute transition-transform duration-75 origin-top-left"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px)`,
          }}
        >
          <svg
            ref={svgRef}
            width={canvasWidth}
            height={canvasHeight}
            onClick={handleCanvasClick}
            className="bg-white shadow-2xl border-2 border-stone-800"
            style={{
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            <defs>
              {/* Millimeter Graph Grid Pattern */}
              <pattern
                id="outcrop-mm-grid"
                width={cellPx}
                height={cellPx}
                patternUnits="userSpaceOnUse"
              >
                {/* 5 minor subdivisions per cm box (2mm ticks) */}
                {Array.from({ length: scaleConfig.gridMinorSubdivisions }).map((_, idx) => {
                  const subPos = (cellPx / scaleConfig.gridMinorSubdivisions) * idx;
                  return (
                    <React.Fragment key={idx}>
                      <line
                        x1={subPos}
                        y1={0}
                        x2={subPos}
                        y2={cellPx}
                        stroke="#F1F5F9"
                        strokeWidth="0.75"
                      />
                      <line
                        x1={0}
                        y1={subPos}
                        x2={cellPx}
                        y2={subPos}
                        stroke="#F1F5F9"
                        strokeWidth="0.75"
                      />
                    </React.Fragment>
                  );
                })}
                {/* Major grid lines (1 cm) */}
                <rect
                  x="0"
                  y="0"
                  width={cellPx}
                  height={cellPx}
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.25"
                />
              </pattern>

              {/* Diagonal stripe pattern for Torridon Group */}
              <pattern
                id="torridon-stripes"
                width="12"
                height="12"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="12" stroke="#9333EA" strokeWidth="2.5" />
              </pattern>
            </defs>

            {/* 1. Complete Graph Paper Grid Background */}
            <rect width={canvasWidth} height={canvasHeight} fill="url(#outcrop-mm-grid)" />

            {/* 2. Top and Left Coordinate Labels (e.g. 20, 21, 22, 23 and 11, 12, 13, 14, 15) */}
            {/* Top Coordinate Header Numbers */}
            {Array.from({ length: scaleConfig.totalGridColumns }).map((_, colIdx) => {
              const coordNum = scaleConfig.startCoordX + colIdx * scaleConfig.coordStep;
              const xPos = colIdx * cellPx + cellPx / 2;
              return (
                <text
                  key={`coord-x-${colIdx}`}
                  x={xPos}
                  y="18"
                  textAnchor="middle"
                  className="font-serif italic text-xs font-bold fill-stone-800"
                >
                  {coordNum}
                </text>
              );
            })}

            {/* Left Coordinate Header Numbers */}
            {Array.from({ length: scaleConfig.totalGridRows }).map((_, rowIdx) => {
              // Y numbers usually increase upwards or downwards; Cam Loch counts upwards from 11 at bottom to 15 at top
              const coordNum = scaleConfig.startCoordY + (scaleConfig.totalGridRows - 1 - rowIdx) * scaleConfig.coordStep;
              const yPos = rowIdx * cellPx + cellPx / 2;
              return (
                <text
                  key={`coord-y-${rowIdx}`}
                  x="18"
                  y={yPos}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="font-serif italic text-xs font-bold fill-stone-800"
                >
                  {coordNum}
                </text>
              );
            })}

            {/* 3. LITHOLOGY FORMATION POLYGONS */}
            {lithologies.map((unit) => {
              if (!unit.polygon || unit.polygon.length < 3) return null;
              const svgPoints = unit.polygon
                .map((pt) => `${pt.x * cellPx},${pt.y * cellPx}`)
                .join(' ');
              return (
                <g key={unit.id} className="transition-opacity">
                  <polygon
                    points={svgPoints}
                    fill={unit.color}
                    fillOpacity="0.65"
                    stroke={unit.borderColor || '#1E293B'}
                    strokeWidth="1.5"
                  />
                  {unit.pattern === 'diagonal_stripes' && (
                    <polygon
                      points={svgPoints}
                      fill="url(#torridon-stripes)"
                      fillOpacity="0.4"
                    />
                  )}
                  {/* Center Unit Label */}
                  {unit.polygon.length > 0 && (
                    <text
                      x={
                        (unit.polygon.reduce((acc, p) => acc + p.x, 0) /
                          unit.polygon.length) *
                        cellPx
                      }
                      y={
                        (unit.polygon.reduce((acc, p) => acc + p.y, 0) /
                          unit.polygon.length) *
                        cellPx
                      }
                      textAnchor="middle"
                      className="font-serif italic text-[11px] font-bold fill-slate-900 pointer-events-none drop-shadow-xs"
                    >
                      {unit.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* In-progress Lithology Polygon */}
            {activeTool === 'lithology' && activePolyPoints.length > 0 && (
              <polyline
                points={activePolyPoints
                  .map((p) => `${p.x * cellPx},${p.y * cellPx}`)
                  .join(' ')}
                fill="none"
                stroke={activeLithologyUnit?.color || '#3B82F6'}
                strokeWidth="2"
                strokeDasharray="4,3"
              />
            )}

            {/* 4. STRUCTURAL GEOLOGY SYMBOLS (Bedding, Inverted, Gneissic Banding, Thrust Faults, Dykes) */}
            {structures.map((sym) => {
              const cx = sym.x * cellPx;
              const cy = sym.y * cellPx;
              const strikeRad = ((sym.strikeDeg - 90) * Math.PI) / 180;
              const strikeLen = 14;

              // Strike line endpoints
              const x1 = cx - strikeLen * Math.cos(strikeRad);
              const y1 = cy - strikeLen * Math.sin(strikeRad);
              const x2 = cx + strikeLen * Math.cos(strikeRad);
              const y2 = cy + strikeLen * Math.sin(strikeRad);

              // Perpendicular dip tick
              const perpRad = strikeRad + Math.PI / 2;
              const dipLen = 7;
              const dx = cx + dipLen * Math.cos(perpRad);
              const dy = cy + dipLen * Math.sin(perpRad);

              if (sym.type === 'bedding') {
                return (
                  <g key={sym.id} className="cursor-pointer group">
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeWidth="2.5" />
                    <line x1={cx} y1={cy} x2={dx} y2={dy} stroke="#000" strokeWidth="2.5" />
                    <text
                      x={dx + 4}
                      y={dy + 3}
                      className="text-[9.5px] font-mono font-bold fill-black"
                    >
                      {sym.dipDeg}
                    </text>
                    {sym.label && (
                      <text
                        x={cx}
                        y={cy - 6}
                        textAnchor="middle"
                        className="text-[8.5px] font-mono fill-stone-700"
                      >
                        {sym.label.split('/')[0]?.trim()}
                      </text>
                    )}
                  </g>
                );
              }

              if (sym.type === 'inverted_bedding') {
                return (
                  <g key={sym.id} className="cursor-pointer group">
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeWidth="2.5" />
                    {/* Inverted curve */}
                    <path
                      d={`M ${cx} ${cy} C ${cx + 8} ${cy + 8}, ${cx + 12} ${cy}, ${cx + 8} ${cy - 8}`}
                      fill="none"
                      stroke="#000"
                      strokeWidth="2"
                    />
                    <text
                      x={cx + 14}
                      y={cy + 4}
                      className="text-[9.5px] font-mono font-bold fill-black"
                    >
                      {sym.dipDeg}
                    </text>
                  </g>
                );
              }

              if (sym.type === 'gneissic_banding') {
                return (
                  <g key={sym.id} className="cursor-pointer group">
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#DC2626" strokeWidth="2.5" />
                    <line x1={cx} y1={cy} x2={dx} y2={dy} stroke="#DC2626" strokeWidth="2.5" />
                    <text
                      x={dx + 4}
                      y={dy + 3}
                      className="text-[9.5px] font-mono font-bold fill-red-700"
                    >
                      {sym.dipDeg}
                    </text>
                  </g>
                );
              }

              if (sym.type === 'thrust_fault' && sym.linePoints && sym.linePoints.length >= 2) {
                const pts = sym.linePoints;
                const pathStr = pts
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x * cellPx} ${p.y * cellPx}`)
                  .join(' ');
                return (
                  <g key={sym.id}>
                    <path d={pathStr} fill="none" stroke="#991B1B" strokeWidth="2.5" />
                    {/* Directional teeth along fault */}
                    {pts.map((p, idx) => {
                      if (idx === pts.length - 1) return null;
                      const next = pts[idx + 1];
                      const mx = ((p.x + next.x) / 2) * cellPx;
                      const my = ((p.y + next.y) / 2) * cellPx;
                      const angle = Math.atan2(next.y - p.y, next.x - p.x);
                      const toothLen = 7;
                      const tx = mx + toothLen * Math.cos(angle - Math.PI / 2);
                      const ty = my + toothLen * Math.sin(angle - Math.PI / 2);
                      return (
                        <polygon
                          key={idx}
                          points={`${mx - 4},${my} ${tx},${ty} ${mx + 4},${my}`}
                          fill="#991B1B"
                        />
                      );
                    })}
                  </g>
                );
              }

              if (sym.type === 'dyke' && sym.linePoints && sym.linePoints.length >= 2) {
                const pathStr = sym.linePoints
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x * cellPx} ${p.y * cellPx}`)
                  .join(' ');
                return (
                  <g key={sym.id}>
                    <path
                      d={pathStr}
                      fill="none"
                      stroke="#16A34A"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </g>
                );
              }

              return null;
            })}

            {/* In-progress Structure Line */}
            {(activeTool === 'thrust_fault' || activeTool === 'fault' || activeTool === 'dyke') &&
              activePolyPoints.length > 0 && (
                <polyline
                  points={activePolyPoints
                    .map((p) => `${p.x * cellPx},${p.y * cellPx}`)
                    .join(' ')}
                  fill="none"
                  stroke={activeTool === 'thrust_fault' ? '#991B1B' : '#16A34A'}
                  strokeWidth="2.5"
                  strokeDasharray="4,2"
                />
              )}

            {/* 5. MAPPING BOUNDARY POLYGON (Prominently displayed) */}
            {boundary.points && boundary.points.length > 0 && (
              <g className="boundary-group">
                {/* Boundary Polygon line */}
                {boundary.isClosed ? (
                  <polygon
                    points={boundary.points
                      .map((p) => `${p.x * cellPx},${p.y * cellPx}`)
                      .join(' ')}
                    fill="none"
                    stroke={boundary.color || '#4C1D95'}
                    strokeWidth={boundary.strokeWidth || 2.5}
                    className="filter drop-shadow-sm"
                  />
                ) : (
                  <polyline
                    points={boundary.points
                      .map((p) => `${p.x * cellPx},${p.y * cellPx}`)
                      .join(' ')}
                    fill="none"
                    stroke={boundary.color || '#4C1D95'}
                    strokeWidth={boundary.strokeWidth || 2.5}
                    strokeDasharray="6,3"
                  />
                )}

                {/* Boundary Vertices */}
                {boundary.points.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x * cellPx}
                    cy={pt.y * cellPx}
                    r={idx === 0 ? 5 : 4}
                    fill={idx === 0 ? '#10B981' : boundary.color || '#4C1D95'}
                    stroke="#FFF"
                    strokeWidth="1.5"
                    className="cursor-pointer hover:scale-125 transition-transform"
                  >
                    <title>{`Vertex #${idx + 1} (${(pt.x * scaleConfig.metersPerCentimeter).toFixed(0)}m, ${(pt.y * scaleConfig.metersPerCentimeter).toFixed(0)}m)`}</title>
                  </circle>
                ))}

                {/* Guide line to cursor while placing boundary */}
                {activeTool === 'boundary' && !boundary.isClosed && boundary.points.length > 0 && (
                  <>
                    <line
                      x1={boundary.points[boundary.points.length - 1].x * cellPx}
                      y1={boundary.points[boundary.points.length - 1].y * cellPx}
                      x2={mouseGridPos.x * cellPx}
                      y2={mouseGridPos.y * cellPx}
                      stroke="#8B5CF6"
                      strokeWidth="1.5"
                      strokeDasharray="4,4"
                    />
                    {boundary.points.length >= 3 && (
                      <line
                        x1={mouseGridPos.x * cellPx}
                        y1={mouseGridPos.y * cellPx}
                        x2={boundary.points[0].x * cellPx}
                        y2={boundary.points[0].y * cellPx}
                        stroke="#10B981"
                        strokeWidth="1"
                        strokeDasharray="2,2"
                      />
                    )}
                  </>
                )}
              </g>
            )}

            {/* 6. CAM LOCH GRAPHIC SCALE BAR & NORTH ARROW (Upper Left) */}
            <g transform="translate(60, 40)" className="pointer-events-none select-none">
              {/* North Arrow */}
              <g transform="translate(0, 30)">
                <line x1="0" y1="40" x2="0" y2="-15" stroke="#000" strokeWidth="2.5" />
                <polygon points="0,-20 -5,5 0,0 5,5" fill="#000" />
                <text
                  x="0"
                  y="55"
                  textAnchor="middle"
                  className="font-serif italic font-bold text-sm fill-black"
                >
                  N
                </text>
              </g>

              {/* Graphic Scale Bar */}
              <g transform="translate(30, 0)">
                <rect x="0" y="0" width={scaleBarLengthPx} height="6" fill="#000" />
                <rect x="0" y="0" width={scaleBarLengthPx / 2} height="6" fill="#FFF" stroke="#000" strokeWidth="1" />
                <line x1="0" y1="-3" x2="0" y2="9" stroke="#000" strokeWidth="1.5" />
                <line x1={scaleBarLengthPx / 2} y1="-3" x2={scaleBarLengthPx / 2} y2="9" stroke="#000" strokeWidth="1.5" />
                <line x1={scaleBarLengthPx} y1="-3" x2={scaleBarLengthPx} y2="9" stroke="#000" strokeWidth="1.5" />
                <text x="0" y="-6" textAnchor="middle" className="text-[10px] font-mono font-bold fill-black">
                  0
                </text>
                <text
                  x={scaleBarLengthPx / 2}
                  y="-6"
                  textAnchor="middle"
                  className="text-[10px] font-mono font-bold fill-black"
                >
                  {scaleBarMeters >= 1000 ? `${(scaleBarMeters / 2000).toFixed(1)} km` : `${scaleBarMeters / 2} m`}
                </text>
                <text
                  x={scaleBarLengthPx}
                  y="-6"
                  textAnchor="middle"
                  className="text-[10px] font-mono font-bold fill-black"
                >
                  {scaleBarMeters >= 1000 ? `${scaleBarKm} km` : `${scaleBarMeters} m`}
                </text>
              </g>
            </g>

            {/* Hover Snap Crosshair Indicator */}
            {activeTool !== 'select' && (
              <g pointerEvents="none">
                <circle
                  cx={mouseGridPos.x * cellPx}
                  cy={mouseGridPos.y * cellPx}
                  r="4"
                  fill="#F59E0B"
                  stroke="#FFF"
                  strokeWidth="1.5"
                />
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Structure Placement Popup / Dialog */}
      {pendingStructurePos && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 shadow-2xl text-white w-80 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="font-bold text-xs flex items-center gap-1.5 text-amber-400">
                <Compass className="w-4 h-4" />
                <span>Place Geological Structure</span>
              </span>
              <button
                type="button"
                onClick={() => setPendingStructurePos(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">
                  Strike Azimuth (°)
                </label>
                <input
                  type="number"
                  min="0"
                  max="360"
                  value={structureStrike}
                  onChange={(e) => setStructureStrike(Number(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white font-mono font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">
                  Dip Angle (°)
                </label>
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={structureDip}
                  onChange={(e) => setStructureDip(Number(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-1">
                Display Label
              </label>
              <input
                type="text"
                placeholder={`${String(structureStrike).padStart(3, '0')} / ${String(structureDip).padStart(2, '0')}`}
                value={structureLabel}
                onChange={(e) => setStructureLabel(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white text-xs font-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingStructurePos(null)}
                className="px-3 py-1 rounded text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePendingStructure}
                className="px-3.5 py-1 rounded text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shadow-sm"
              >
                Place Symbol
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Coordinate & Scale Telemetry Bar */}
      <div className="bg-slate-950/95 border-t border-slate-800 text-[10.5px] font-mono text-slate-400 px-4 py-1.5 flex flex-wrap items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-4">
          <span>
            Cursor:{' '}
            <strong className="text-white">
              {(mouseGridPos.x * scaleConfig.metersPerCentimeter).toFixed(1)}m E,{' '}
              {(mouseGridPos.y * scaleConfig.metersPerCentimeter).toFixed(1)}m N
            </strong>
          </span>
          <span>
            Grid Col: <strong className="text-cyan-300">{(scaleConfig.startCoordX + mouseGridPos.x).toFixed(1)}</strong> /
            Row: <strong className="text-cyan-300">{(scaleConfig.startCoordY + mouseGridPos.y).toFixed(1)}</strong>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span>
            Boundary Status:{' '}
            <strong className={boundary.isClosed ? 'text-emerald-400' : 'text-amber-400'}>
              {boundary.isClosed
                ? `Closed (${boundary.points.length} vertices, ${(boundary.calculatedAreaM2).toLocaleString()} m²)`
                : boundary.points.length > 0
                ? `Drawing (${boundary.points.length} vertices)`
                : 'Not Set (Click Boundary Tool)'}
            </strong>
          </span>
          <span className="text-slate-500">Hold Alt or Middle-Click to Pan</span>
        </div>
      </div>
    </div>
  );
};
