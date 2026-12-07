import React, { useRef, useState, useEffect } from 'react';
import { X, RotateCcw, Check, Upload, Sparkles, PenTool } from 'lucide-react';

interface CoreSketchPadModalProps {
  isOpen: boolean;
  depthM: number;
  initialTitle?: string;
  initialImageDataUrl?: string;
  onClose: () => void;
  onSave: (payload: { depthM: number; title: string; imageDataUrl: string }) => void;
}

const GEOLOGICAL_PENS: { label: string; color: string }[] = [
  { label: 'Ink / S0', color: '#0f172a' },
  { label: 'Chlorite', color: '#84cc16' },
  { label: 'Pyrite (Py)', color: '#facc15' },
  { label: 'Pyrrhotite (Po)', color: '#b45309' },
  { label: 'Quartz (Q)', color: '#ffffff' },
  { label: 'Chert / Graphite', color: '#334155' },
  { label: 'Vein / Asp', color: '#dc2626' },
];

const QUICK_STAMPS = ['chlorite', 'Po', 'Q', 'Py', 'Asp', 'Chert nodule', 'So'];

export const CoreSketchPadModal: React.FC<CoreSketchPadModalProps> = ({
  isOpen,
  depthM,
  initialTitle,
  initialImageDataUrl,
  onClose,
  onSave,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sketchDepth, setSketchDepth] = useState<number>(depthM);
  const [sketchTitle, setSketchTitle] = useState<string>(
    initialTitle || `SKETCH CORE AT ${depthM} M`
  );
  const [penColor, setPenColor] = useState<string>('#0f172a');
  const [penSize, setPenSize] = useState<number>(3);
  const [activeStamp, setActiveStamp] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const drawBaseCoreOutline = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Core cylinder outline inside sketch pad
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 38);
    ctx.lineTo(width - 70, 38);
    ctx.quadraticCurveTo(width - 42, 68, width - 70, 98);
    ctx.lineTo(40, 98);
    ctx.quadraticCurveTo(18, 68, 40, 38);
    ctx.stroke();

    // Right end ellipse
    ctx.beginPath();
    ctx.ellipse(width - 70, 68, 12, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
  };

  useEffect(() => {
    if (!isOpen) return;
    setSketchDepth(depthM);
    setSketchTitle(initialTitle || `SKETCH CORE AT ${depthM} M`);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (initialImageDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = initialImageDataUrl;
    } else {
      drawBaseCoreOutline(ctx, canvas.width, canvas.height);
    }
  }, [isOpen, depthM, initialTitle, initialImageDataUrl]);

  if (!isOpen) return null;

  const getPos = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);

    if (activeStamp) {
      ctx.save();
      ctx.font = 'bold 12px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(activeStamp, x, y);
      ctx.restore();
      setActiveStamp(null);
      return;
    }

    ctx.strokeStyle = penColor;
    ctx.lineWidth = penSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const handleAutoSampleSketch = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    drawBaseCoreOutline(ctx, w, h);

    // Chlorite upper rind
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(46, 40, 210, 22);

    // Pyrite / Pyrrhotite pockets
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(140, 62, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(82, 72, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Quartz breccia & chert nodule
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(275, 72, 28, 12, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bedding lines
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    for (let x = 215; x < 310; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 42);
      ctx.lineTo(x - 14, 94);
      ctx.stroke();
    }

    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.fillText('chlorite', 24, 24);
    ctx.fillText('Po', 65, 125);
    ctx.fillText('Q', 120, 125);
    ctx.fillText('Py', 175, 125);
    ctx.fillText('Asp', 112, 142);
    ctx.fillText('chert nodule', 238, 124);
    ctx.fillText('So', 325, 92);
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canvasRef.current) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current!;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <PenTool className="w-4 h-4 text-amber-400" />
              Geological Core Sketch Pad
            </h3>
            <p className="text-xs text-slate-400">
              Draw mineral textures, veins, chert nodules, or stamp structural labels directly onto the core cylinder.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Depth Anchor (m)</label>
            <input
              type="number"
              step="0.5"
              value={sketchDepth}
              onChange={(e) => {
                const nextD = parseFloat(e.target.value) || 0;
                setSketchDepth(nextD);
                setSketchTitle(`SKETCH CORE AT ${nextD} M`);
              }}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Sketch Caption</label>
            <input
              type="text"
              value={sketchTitle}
              onChange={(e) => setSketchTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono"
            />
          </div>
        </div>

        {/* Geological Pens & Labels */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {GEOLOGICAL_PENS.map((pen) => (
              <button
                key={pen.label}
                type="button"
                onClick={() => {
                  setPenColor(pen.color);
                  setActiveStamp(null);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border cursor-pointer ${
                  penColor === pen.color && !activeStamp
                    ? 'border-amber-400 bg-slate-800 text-white'
                    : 'border-slate-700 bg-slate-950 text-slate-300'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-sm border border-slate-500"
                  style={{ backgroundColor: pen.color }}
                />
                <span>{pen.label}</span>
              </button>
            ))}

            <select
              value={penSize}
              onChange={(e) => setPenSize(parseInt(e.target.value, 10) || 3)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs ml-auto"
            >
              <option value={2}>Fine (2px)</option>
              <option value={4}>Medium (4px)</option>
              <option value={8}>Fill Brush (8px)</option>
              <option value={14}>Zone Wash (14px)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">Click stamp then tap canvas:</span>
            {QUICK_STAMPS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setActiveStamp(activeStamp === st ? null : st)}
                className={`px-2 py-0.5 rounded text-xs font-mono border cursor-pointer ${
                  activeStamp === st
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                    : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Drawing Canvas */}
        <div className="border-2 border-slate-700 rounded-lg overflow-hidden bg-white">
          <canvas
            ref={canvasRef}
            width={480}
            height={160}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            onTouchEnd={handlePointerUp}
            className="w-full h-44 cursor-crosshair touch-none block"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const canvas = canvasRef.current;
                if (!canvas) return;
                const ctx = canvas.getContext('2d');
                if (ctx) drawBaseCoreOutline(ctx, canvas.width, canvas.height);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Core Cylinder
            </button>
            <button
              type="button"
              onClick={handleAutoSampleSketch}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Fill Mineralized Core Template
            </button>
            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Upload Sketch
              <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!canvasRef.current) return;
                const dataUrl = canvasRef.current.toDataURL('image/png');
                onSave({
                  depthM: sketchDepth,
                  title: sketchTitle.trim() || `SKETCH CORE AT ${sketchDepth} M`,
                  imageDataUrl: dataUrl,
                });
              }}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Attach Sketch to Geology Notes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
