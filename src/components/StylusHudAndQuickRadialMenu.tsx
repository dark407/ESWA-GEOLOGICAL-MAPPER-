import React, { memo } from 'react';
import {
  StylusTelemetry,
  PalmRejectionMode,
} from '../engine/tabletStylusAndZeroLagEngine';
import {
  PenTool,
  Eraser,
  Layers,
  Activity,
  X,
  Crosshair,
} from 'lucide-react';

export interface RadialMenuItem {
  id: string;
  label: string;
  subLabel?: string;
  icon: React.ReactNode;
  color: string;
  action: () => void;
}

interface StylusHudAndQuickRadialMenuProps {
  telemetry: StylusTelemetry | null;
  palmRejectionMode: PalmRejectionMode;
  onChangePalmRejectionMode: (mode: PalmRejectionMode) => void;
  // Radial Menu State
  isRadialMenuOpen?: boolean;
  radialMenuPos: { x: number; y: number } | null;
  onCloseRadialMenu: () => void;
  onSelectRadialAction: (actionId: string) => void;
  activeFeatureType?: string;
  activeJointSet?: string;
  isMiningMode?: boolean;
}

export const StylusHudAndQuickRadialMenu: React.FC<StylusHudAndQuickRadialMenuProps> = memo(
  ({
    telemetry,
    palmRejectionMode,
    onChangePalmRejectionMode,
    isRadialMenuOpen: isRadialMenuOpenProp,
    radialMenuPos,
    onCloseRadialMenu,
    onSelectRadialAction,
    activeFeatureType = 'joint',
    activeJointSet = 'J1',
    isMiningMode = false,
  }) => {
    const isRadialMenuOpen = isRadialMenuOpenProp ?? Boolean(radialMenuPos);
    void telemetry;
    void palmRejectionMode;
    void onChangePalmRejectionMode;
    void activeFeatureType;
    void activeJointSet;

    // Radial Menu Items configuration
    const radialItems: RadialMenuItem[] = [
      {
        id: 'joint_j1',
        label: 'Set J1 Trace',
        subLabel: 'Joint Set 1',
        icon: <PenTool className="w-4 h-4 text-emerald-400" />,
        color: 'border-emerald-500/80 hover:bg-emerald-950/80 text-emerald-300',
        action: () => onSelectRadialAction('joint_j1'),
      },
      {
        id: 'joint_j2',
        label: 'Set J2 Trace',
        subLabel: 'Joint Set 2',
        icon: <PenTool className="w-4 h-4 text-cyan-400" />,
        color: 'border-cyan-500/80 hover:bg-cyan-950/80 text-cyan-300',
        action: () => onSelectRadialAction('joint_j2'),
      },
      {
        id: 'fault_shear',
        label: 'Fault / Shear',
        subLabel: 'Major Discontinuity',
        icon: <Activity className="w-4 h-4 text-rose-400" />,
        color: 'border-rose-500/80 hover:bg-rose-950/80 text-rose-300',
        action: () => onSelectRadialAction('fault_shear'),
      },
      {
        id: 'lithology_contact',
        label: 'Lithology Contact',
        subLabel: 'Rock Unit Boundary',
        icon: <Layers className="w-4 h-4 text-amber-400" />,
        color: 'border-amber-500/80 hover:bg-amber-950/80 text-amber-300',
        action: () => onSelectRadialAction('lithology_contact'),
      },
      ...(isMiningMode
        ? [
            {
              id: 'channel_sample',
              label: 'Channel Sample',
              subLabel: 'Mining Assay Log',
              icon: <Crosshair className="w-4 h-4 text-yellow-400" />,
              color: 'border-yellow-500/80 hover:bg-yellow-950/80 text-yellow-300',
              action: () => onSelectRadialAction('channel_sample'),
            },
          ]
        : []),
      {
        id: 'eraser',
        label: 'Eraser Tip',
        subLabel: 'Remove Trace',
        icon: <Eraser className="w-4 h-4 text-slate-300" />,
        color: 'border-slate-500/80 hover:bg-slate-800 text-slate-200',
        action: () => onSelectRadialAction('eraser'),
      },
    ];

    const clampedRadialPos =
      radialMenuPos && typeof window !== 'undefined'
        ? {
            x: Math.max(150, Math.min(window.innerWidth - 150, radialMenuPos.x)),
            y: Math.max(140, Math.min(window.innerHeight - 140, radialMenuPos.y)),
          }
        : radialMenuPos;

    return (
      <>
        {/* =========================================================================
            BARREL-BUTTON / LONG-PRESS QUICK RADIAL MENU
            ========================================================================= */}
        {isRadialMenuOpen && clampedRadialPos && (
          <div
            className="fixed inset-0 z-50 pointer-events-auto"
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            {/* Backdrop click to dismiss */}
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-none"
              onClick={onCloseRadialMenu}
            />

            {/* Radial Pie Menu centered at Stylus Tip position */}
            <div
              className="absolute transform -translate-x-1/2 -translate-y-1/2 animate-in fade-in zoom-in-95 duration-100 select-none"
              style={{
                left: `${clampedRadialPos.x}px`,
                top: `${clampedRadialPos.y}px`,
              }}
            >
              {/* Central hub dismiss button */}
              <div className="relative flex items-center justify-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseRadialMenu();
                  }}
                  className="w-12 h-12 rounded-full bg-slate-900 border-2 border-slate-600 text-slate-300 hover:text-white hover:bg-slate-800 shadow-2xl flex items-center justify-center z-10 cursor-pointer active:scale-90 transition-transform"
                  title="Close Radial Menu"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Satellite Radial Buttons arranged in a circle */}
                {radialItems.map((item, index) => {
                  const total = radialItems.length;
                  // Start at top (-90 degrees) and distribute evenly
                  const angleRad = ((index * (360 / total) - 90) * Math.PI) / 180;
                  const radiusPx = 92;
                  const itemX = Math.round(Math.cos(angleRad) * radiusPx);
                  const itemY = Math.round(Math.sin(angleRad) * radiusPx);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        item.action();
                        onCloseRadialMenu();
                      }}
                      className={`absolute left-1/2 top-1/2 w-24 p-2 rounded-xl bg-slate-950/95 border shadow-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all active:scale-95 ${item.color}`}
                      style={{
                        transform: `translate(${itemX}px, ${itemY}px) translate(-50%, -50%)`,
                      }}
                    >
                      <div className="p-1 rounded-lg bg-slate-900/80 mb-0.5">
                        {item.icon}
                      </div>
                      <span className="text-[10px] font-bold leading-tight font-mono">
                        {item.label}
                      </span>
                      {item.subLabel && (
                        <span className="text-[8px] text-slate-400 font-mono truncate max-w-[84px]">
                          {item.subLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </>
    );
  }
);
