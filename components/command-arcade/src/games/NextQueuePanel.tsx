import React from 'react';
import { ListOrdered } from 'lucide-react';
import type { CommandEntry } from '../engine/types';
import { entryLabelOf, entryThemeOf } from './arcadeEntryMeta';

interface NextQueuePanelProps {
  /** Prochaines commandes, dans l'ordre exact de spawn (tête = prochain spawn). */
  entries: CommandEntry[];
}

/**
 * @file NextQueuePanel.tsx
 * @description GAMMA-02 LOT 03/04 — Panneau NEXT COMMANDS à droite de l'arène :
 * aperçu non destructif des prochaines commandes (texte + description pédagogique),
 * dans le même ordre que le spawn réel.
 */
export const NextQueuePanel: React.FC<NextQueuePanelProps> = ({ entries }) => (
  <aside
    aria-label="Prochaines commandes (file NEXT)"
    className="w-48 lg:w-56 shrink-0 pixel-box rounded-sm p-3 flex flex-col gap-2 overflow-hidden"
  >
    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#38BDF8] uppercase tracking-wide">
      <ListOrdered className="w-3.5 h-3.5" />
      <span>Next commands</span>
      <span className="ml-auto font-mono text-slate-400 normal-case">
        {entries.length}
      </span>
    </div>

    {entries.length === 0 && (
      <p className="text-[11px] text-slate-500">Aperçu désactivé (réglage 0).</p>
    )}

    <ol className="flex flex-col gap-1.5 min-h-0">
      {entries.map((entry, idx) => {
        const theme = entryThemeOf(entry);
        return (
          <li
            key={`${entry.id}-${idx}`}
            className={`rounded-xs border-2 bg-[#0F1122] px-2 py-1.5 ${
              idx === 0
                ? 'border-[#FBBF24] shadow-[2px_2px_0px_#060710]'
                : 'border-[#2A3257]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 inline-block shrink-0 ${theme.swatchBgClass}`}
                aria-hidden="true"
              />
              <span
                className={`text-[10px] truncate ${theme.textClass} font-bold`}
                title={entryLabelOf(entry)}
              >
                {entryLabelOf(entry)}
              </span>
              {idx === 0 && (
                <span className="ml-auto text-[9px] font-bold text-[#FBBF24] whitespace-nowrap">
                  SUIVANT
                </span>
              )}
            </div>
            <code className="block font-mono text-[11px] font-bold text-[#4ADE80] truncate mt-0.5">
              {entry.command}
            </code>
            <p className="text-[10px] text-slate-400 leading-snug line-clamp-2 mt-0.5">
              {entry.summary}
            </p>
          </li>
        );
      })}
    </ol>
  </aside>
);
