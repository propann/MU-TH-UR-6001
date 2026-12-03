import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Layers,
  Network,
  Play,
  Smartphone,
  Terminal,
} from 'lucide-react';
import {
  ARCADE_SYSTEMS,
  type ArcadeSystem,
  type ArcadeSystemId,
} from './systems';

const ICONS = { Gamepad2, Network, Smartphone, Layers } as const;

interface ArcadeCenterProps {
  /** Lance le système demandé (un seul actif à la fois, géré par le parent). */
  onLaunch: (id: ArcadeSystemId) => void;
}

/**
 * @file ArcadeCenter.tsx
 * @description GAMMA-02 LOT 01 — Mother Arcade Center : sélecteur 2x2 des quatre
 * systèmes. Navigation clavier (flèches + Entrée) et souris. Les systèmes non
 * développés sont signalés PLANIFIÉ, sans aucune simulation de fonctionnalité.
 */
export const ArcadeCenter: React.FC<ArcadeCenterProps> = ({ onLaunch }) => {
  const [focusIndex, setFocusIndex] = useState(0);
  const tileRefs = useRef<Array<HTMLDivElement | null>>([]);

  const launchable = ARCADE_SYSTEMS.filter((s) => s.status === 'available');

  const focusTile = useCallback((idx: number) => {
    setFocusIndex(idx);
    tileRefs.current[idx]?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const cols = 2;
    let next = focusIndex;
    if (e.key === 'ArrowRight') next = (focusIndex + 1) % ARCADE_SYSTEMS.length;
    else if (e.key === 'ArrowLeft')
      next = (focusIndex - 1 + ARCADE_SYSTEMS.length) % ARCADE_SYSTEMS.length;
    else if (e.key === 'ArrowDown')
      next = (focusIndex + cols) % ARCADE_SYSTEMS.length;
    else if (e.key === 'ArrowUp')
      next = (focusIndex - cols + ARCADE_SYSTEMS.length) % ARCADE_SYSTEMS.length;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const sys = ARCADE_SYSTEMS[focusIndex];
      if (sys.status === 'available') onLaunch(sys.id);
      return;
    } else return;
    e.preventDefault();
    focusTile(next);
  };

  useEffect(() => {
    tileRefs.current[0]?.focus();
  }, []);

  return (
    <div
      className="max-w-5xl mx-auto px-6 py-6 flex flex-col min-h-[calc(100vh-7.5rem)]"
      role="navigation"
      aria-label="Mother Arcade Center — sélecteur de systèmes"
      onKeyDown={onKeyDown}
    >
      <div className="mb-5">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#FBBF24] flex items-center gap-2.5">
          <Terminal className="w-6 h-6" />
          MOTHER ARCADE CENTER
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
          Quatre systèmes, un seul écran. Sélectionnez une machine — flèches du
          clavier + Entrée, ou souris. Un seul jeu actif à la fois.
        </p>
      </div>

      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1"
        role="grid"
        aria-label="Grille des systèmes disponibles"
      >
        {ARCADE_SYSTEMS.map((sys: ArcadeSystem, idx: number) => {
          const Icon = ICONS[sys.icon];
          const available = sys.status === 'available';
          const focused = idx === focusIndex;
          return (
            <div
              key={sys.id}
              ref={(el) => {
                tileRefs.current[idx] = el;
              }}
              role="gridcell"
              tabIndex={-1}
              aria-label={`${sys.slot} — ${sys.name} — ${available ? 'disponible' : 'planifié'}`}
              onMouseEnter={() => setFocusIndex(idx)}
              onClick={() => {
                if (available) onLaunch(sys.id);
              }}
              className={`pixel-box rounded-sm p-5 flex flex-col gap-3 outline-none transition-colors cursor-pointer ${
                focused
                  ? 'border-[#FBBF24] shadow-[4px_4px_0px_#060710,0_0_0_2px_#FBBF24]'
                  : ''
              } ${available ? 'hover:border-[#526099]' : 'opacity-80'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-display text-2xl font-bold text-[#38BDF8]">
                    {sys.slot}
                  </span>
                  <span
                    className={`w-11 h-11 rounded-xs border-2 border-[#353E6B] bg-[#0F1122] flex items-center justify-center ${
                      available ? 'text-[#4ADE80]' : 'text-slate-500'
                    }`}
                  >
                    <Icon className="w-6 h-6" />
                  </span>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-1 rounded-xs border-2 whitespace-nowrap ${
                    available
                      ? 'bg-[#4ADE80] border-[#DCFCE7] text-[#060710]'
                      : 'bg-[#232A4A] border-[#353E6B] text-[#FBBF24]'
                  }`}
                >
                  {available ? 'DISPONIBLE' : 'PLANIFIÉ'}
                </span>
              </div>

              <div>
                <h2 className="font-display text-base font-bold text-slate-100">
                  {sys.name}
                </h2>
                <p className="text-xs font-bold text-[#C084FC] mt-0.5">
                  {sys.tagline}
                </p>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed flex-1">
                {available ? sys.description : sys.plannedNote ?? sys.description}
              </p>

              {available ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLaunch(sys.id);
                  }}
                  className="self-start px-4 py-2 rounded-xs bg-[#4ADE80] hover:bg-[#22C55E] text-[#060710] font-bold text-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Lancer
                </button>
              ) : (
                <span className="self-start px-4 py-2 rounded-xs bg-[#0F1122] border-2 border-[#2A3257] text-slate-400 font-bold text-xs whitespace-nowrap cursor-not-allowed">
                  Indisponible — développement planifié
                </span>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-500 mt-4">
        {launchable.length} système(s) jouable(s) — les autres tuiles seront
        activées par de futures missions. Aucune fonctionnalité simulée.
      </p>
    </div>
  );
};
