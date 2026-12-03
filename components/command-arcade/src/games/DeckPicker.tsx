import React from 'react';
import { CheckSquare, Square } from 'lucide-react';
import type { CommandCategory } from '../engine/types';
import { getCategoryTheme } from '../themes/systemThemes';
import { LEARNING_PATHS, sameSelection } from '../engine/deckSelection';

/**
 * @file DeckPicker.tsx
 * @description Sélecteur de decks par cases à cocher, commun à l'Entraînement et à
 * l'Arcade : une ligne « Parcours » (préréglages alignés sur la formation) et une
 * liste de domaines à cocher librement, avec « Tout cocher » / « Tout décocher ».
 */

interface CheckChipProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  /** Classe de la pastille de couleur du domaine. */
  swatchClass?: string;
  /** Classe de fond quand la case est cochée. */
  activeClass?: string;
  count?: number;
}

/** Case à cocher en forme de pastille, avec la couleur du domaine. */
export const CheckChip: React.FC<CheckChipProps> = ({
  label,
  checked,
  onToggle,
  swatchClass,
  activeClass,
  count,
}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    onClick={onToggle}
    className={`pl-1.5 pr-2.5 py-1 text-xs rounded-xs border-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
      checked
        ? `${activeClass ?? 'bg-[#38BDF8] text-[#060710]'} border-[#E0F2FE] font-bold`
        : 'bg-[#0F1122] border-[#353E6B] text-slate-400 hover:border-[#526099] hover:text-slate-200'
    }`}
  >
    {checked ? (
      <CheckSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
    ) : (
      <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
    )}
    {swatchClass && (
      <span
        className={`w-2 h-2 inline-block shrink-0 ${checked ? 'bg-[#060710]' : swatchClass}`}
        aria-hidden="true"
      />
    )}
    <span>{label}</span>
    {typeof count === 'number' && (
      <span className={checked ? 'opacity-70' : 'text-slate-500'}>{count}</span>
    )}
  </button>
);

const smallBtn =
  'px-2 py-0.5 text-[11px] rounded-xs border border-[#353E6B] bg-[#0F1122] text-slate-300 hover:text-white hover:border-[#526099] cursor-pointer whitespace-nowrap';

interface DeckPickerProps {
  /** Domaines disponibles, dans l'ordre d'affichage. */
  categories: CommandCategory[];
  /** Domaines cochés. */
  selected: ReadonlySet<CommandCategory>;
  onChange: (next: Set<CommandCategory>) => void;
  /** Nombre de cartes par domaine, affiché sur chaque case. */
  counts?: Partial<Record<CommandCategory, number>>;
  /** Appelé par un parcours (par défaut : coche exactement ses domaines). */
  onPath?: (categories: CommandCategory[]) => void;
  /** Appelé par Tout cocher / Tout décocher (par défaut : domaines seulement). */
  onAll?: (checked: boolean) => void;
  /** Contenu ajouté sous les domaines (ex. raccourcis clavier dans l'Arcade). */
  children?: React.ReactNode;
}

export const DeckPicker: React.FC<DeckPickerProps> = ({
  categories,
  selected,
  onChange,
  counts,
  onPath,
  onAll,
  children,
}) => {
  const toggle = (cat: CommandCategory) => {
    const next = new Set(selected);
    if (next.has(cat)) next.delete(cat);
    else next.add(cat);
    onChange(next);
  };

  const applyPath = (cats: CommandCategory[]) =>
    onPath ? onPath(cats) : onChange(new Set(cats));
  const applyAll = (checked: boolean) =>
    onAll ? onAll(checked) : onChange(checked ? new Set(categories) : new Set());

  const paths = LEARNING_PATHS.filter((p) => p.categories.some((c) => categories.includes(c)));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#FBBF24] w-[72px] shrink-0">Parcours</span>
        {paths.map((p) => {
          const cats = p.categories.filter((c) => categories.includes(c));
          const active = sameSelection(selected, cats);
          return (
            <button
              key={p.id}
              type="button"
              title={p.hint}
              onClick={() => applyPath(cats)}
              className={`px-2.5 py-1 text-xs rounded-xs border-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#FBBF24] border-[#FEF3C7] text-[#060710] font-bold'
                  : 'bg-[#0F1122] border-[#353E6B] text-slate-200 hover:border-[#FBBF24]'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#38BDF8] w-[72px] shrink-0">Commandes</span>
        <button type="button" className={smallBtn} onClick={() => applyAll(true)}>
          Tout cocher
        </button>
        <button type="button" className={smallBtn} onClick={() => applyAll(false)}>
          Tout décocher
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 sm:pl-[78px]">
        {categories.map((cat) => {
          const theme = getCategoryTheme(cat);
          return (
            <CheckChip
              key={cat}
              label={cat}
              checked={selected.has(cat)}
              onToggle={() => toggle(cat)}
              swatchClass={theme.swatchBgClass}
              activeClass={theme.activeBgClass}
              count={counts?.[cat]}
            />
          );
        })}
      </div>

      {children}

      <p className="text-[11px] text-slate-400 sm:pl-[78px]">
        Coche les decks que tu veux travailler (autant que tu veux), ou choisis un parcours.
      </p>
    </div>
  );
};
