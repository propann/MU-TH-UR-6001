import React, { useState } from 'react';
import { CheckSquare, ChevronDown, ChevronRight, Square } from 'lucide-react';
import type { CommandCategory } from '../engine/types';
import { getCategoryTheme } from '../themes/systemThemes';
import { CATEGORY_FAMILIES, LEARNING_PATHS, sameSelection } from '../engine/deckSelection';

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

  // Familles dépliables : uniquement les familles ayant au moins un domaine disponible.
  const families = CATEGORY_FAMILIES.map((f) => ({
    ...f,
    categories: f.categories.filter((c) => categories.includes(c)),
  })).filter((f) => f.categories.length > 0);

  // État déplié : ouvert par défaut si la famille contient une sélection active.
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      families.map((f) => [
        f.id,
        f.categories.some((c) => selected.has(c)),
      ])
    )
  );

  const toggleFamily = (fam: { categories: CommandCategory[] }) => {
    const next = new Set(selected);
    const allSelected = fam.categories.every((c) => next.has(c));
    if (allSelected) fam.categories.forEach((c) => next.delete(c));
    else fam.categories.forEach((c) => next.add(c));
    onChange(next);
  };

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

      {/* Domaines regroupés par familles dépliables, avec case à cocher par famille */}
      <div className="space-y-1.5 sm:pl-[78px]">
        {families.map((fam) => {
          const total = fam.categories.length;
          const selectedCount = fam.categories.filter((c) => selected.has(c)).length;
          const allSelected = selectedCount === total;
          const someSelected = selectedCount > 0;
          const isOpen = open[fam.id] ?? someSelected;
          return (
            <div key={fam.id} className="rounded-xs border-2 border-[#353E6B] bg-[#0F1122]">
              <div className="flex items-center gap-1.5 px-2 py-1">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={allSelected ? true : someSelected ? 'mixed' : false}
                  title={allSelected ? 'Tout décocher cette famille' : 'Tout cocher cette famille'}
                  onClick={() => toggleFamily(fam)}
                  className={`p-0.5 rounded-xs cursor-pointer ${allSelected ? 'text-[#38BDF8]' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  {allSelected ? (
                    <CheckSquare className="w-4 h-4" aria-hidden="true" />
                  ) : someSelected ? (
                    <span className="w-4 h-4 rounded-[2px] border-2 border-[#38BDF8] bg-[#38BDF8]/40 inline-block" aria-hidden="true" />
                  ) : (
                    <Square className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [fam.id]: !isOpen }))}
                  aria-expanded={isOpen}
                  className="flex-1 flex items-center gap-1.5 text-left text-xs font-bold text-slate-100 cursor-pointer py-0.5"
                >
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                  )}
                  <span>{fam.label}</span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {selectedCount}/{total}
                  </span>
                </button>
              </div>
              {isOpen && (
                <div className="flex flex-wrap items-center gap-1.5 px-2 pb-2 pl-7">
                  {fam.categories.map((cat) => {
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
              )}
            </div>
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
