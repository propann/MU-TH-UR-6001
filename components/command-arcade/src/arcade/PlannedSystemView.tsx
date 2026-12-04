import React from 'react';
import { ArrowLeft, Construction } from 'lucide-react';
import type { ArcadeSystem } from './systems';

interface PlannedSystemViewProps {
  system: ArcadeSystem;
  /** Retour au sélecteur Mother Arcade Center. */
  onBack: () => void;
}

/**
 * @file PlannedSystemView.tsx
 * @description GAMMA-02 LOT 01 — Écran d'un système planifié : état réel affiché,
 * aucune fonctionnalité simulée, retour vers le sélecteur.
 */
export const PlannedSystemView: React.FC<PlannedSystemViewProps> = ({
  system,
  onBack,
}) => (
  <div className="max-w-3xl mx-auto px-6 py-10">
    <div className="pixel-box rounded-sm p-6 md:p-8 text-center space-y-4">
      <Construction className="w-10 h-10 text-[#FBBF24] mx-auto" />
      <h1 className="font-display text-xl font-bold text-[#FBBF24]">
        {system.slot} — {system.name}
      </h1>
      <span className="inline-block text-[10px] font-bold px-2 py-1 rounded-xs border-2 bg-[#232A4A] border-[#353E6B] text-[#FBBF24]">
        PLANIFIÉ — INDISPONIBLE
      </span>
      <p className="text-sm text-slate-300 leading-relaxed max-w-xl mx-auto">
        {system.plannedNote ?? system.description}
      </p>
      <p className="text-xs text-slate-500">
        Cet espace accueillera un système indépendant avec son propre cycle de
        vie, ses paramètres et sa persistance. Aucune simulation de
        fonctionnalité n'est proposée ici.
      </p>
      <button
        type="button"
        onClick={onBack}
        className="mt-2 px-4 py-2.5 rounded-xs bg-[#FBBF24] hover:bg-[#FDE68A] text-[#060710] font-bold text-xs pixel-btn inline-flex items-center gap-1.5 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Retour au Mother Arcade Center
      </button>
    </div>
  </div>
);
