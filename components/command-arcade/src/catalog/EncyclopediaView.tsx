import React, { useMemo, useState } from 'react';
import { BookOpen, Keyboard, Play, Search, Terminal } from 'lucide-react';
import { ALL_SHORTCUTS } from '../catalog/index';
import { CATEGORY_ORDER } from '../engine/deckSelection';
import type {
  CommandCategory,
  CommandEntry,
  CommandMastery,
  ShortcutEntry,
  ShortcutMastery,
  ShortcutSystem,
} from '../engine/types';
import {
  getCategoryTheme,
  getShortcutSystemTheme,
} from '../themes/systemThemes';

/**
 * @file EncyclopediaView.tsx
 * @description Bibliothèque complète (Commandes & Raccourcis) avec recherche instantanée,
 * filtres par système/catégorie et dissection anatomique de chaque option.
 */

interface EncyclopediaViewProps {
  commands: CommandEntry[];
  masteryMap: Record<string, CommandMastery>;
  shortcutMastery: Record<string, ShortcutMastery>;
  // GAMMA-02 LOT 02 : optionnels — sans handler, aucun bouton d'entraînement
  // n'est affiché (section retirée de la navigation, préservée pour Network Rescue).
  onPracticeCommand?: (commandId: string) => void;
  onPracticeShortcut?: (shortcutId: string) => void;
  compactHeader?: boolean;
}

const COMMAND_CATEGORIES: Array<'Toutes' | CommandCategory> = ['Toutes', ...CATEGORY_ORDER];

const SHORTCUT_SYSTEMS: Array<'Tous' | ShortcutSystem> = [
  'Tous',
  'Omarchy (Hyprland)',
  'Linux & Terminal',
  'Windows 11',
  'macOS',
];

/**
 * Vue principale de documentation permettant d'explorer les fiches détaillées
 * puis de lancer directement l'entraînement ciblé sur n'importe quel élément.
 */
export const EncyclopediaView: React.FC<EncyclopediaViewProps> = ({
  commands,
  masteryMap,
  shortcutMastery,
  onPracticeCommand,
  onPracticeShortcut,
  compactHeader = false,
}) => {
  const [activeTab, setActiveTab] = useState<'commands' | 'shortcuts'>('commands');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Toutes' | CommandCategory>('Toutes');
  const [selectedSystem, setSelectedSystem] = useState<'Tous' | ShortcutSystem>('Tous');
  const [selectedCmd, setSelectedCmd] = useState<CommandEntry | null>(commands[0] ?? null);
  const [selectedShortcut, setSelectedShortcut] = useState<ShortcutEntry | null>(
    ALL_SHORTCUTS[0] ?? null
  );

  const filteredCommands = useMemo(() => {
    const q = search.trim().toLowerCase();
    return commands.filter((c) => {
      if (selectedCategory !== 'Toutes' && c.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        c.command.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.tssrContext.toLowerCase().includes(q)
      );
    });
  }, [commands, search, selectedCategory]);

  const filteredShortcuts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_SHORTCUTS.filter((sc) => {
      if (selectedSystem !== 'Tous' && sc.system !== selectedSystem) return false;
      if (!q) return true;
      return (
        sc.keys.join(' ').toLowerCase().includes(q) ||
        sc.arcadeAlias.toLowerCase().includes(q) ||
        sc.action.toLowerCase().includes(q) ||
        sc.explanation.toLowerCase().includes(q) ||
        sc.category.toLowerCase().includes(q)
      );
    });
  }, [search, selectedSystem]);

  const getCommandMastery = (id: string) => {
    const m = masteryMap[id];
    if (!m || m.attempts === 0) return 0;
    return Math.min(100, Math.round((m.successes / m.attempts) * 100));
  };

  const getShortcutMastery = (id: string) => {
    const m = shortcutMastery[id];
    if (!m || m.attempts === 0) return 0;
    return Math.min(100, Math.round((m.successes / m.attempts) * 100));
  };

  return (
    <div className={compactHeader ? '' : 'max-w-6xl mx-auto px-6 py-6'}>
      {/* Library Header + Main Tab Switcher (Commandes vs Raccourcis) + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-2 p-1 pixel-box-dark rounded-xs">
          <button
            type="button"
            onClick={() => {
              setActiveTab('commands');
              setSearch('');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xs transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'commands'
                ? 'bg-[#38BDF8] text-[#060710]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>Commandes ({commands.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('shortcuts');
              setSearch('');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xs transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'shortcuts'
                ? 'bg-[#FBBF24] text-[#060710]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Keyboard className="w-4 h-4" />
            <span>Raccourcis Clavier ({ALL_SHORTCUTS.length})</span>
          </button>
        </div>

        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'commands'
                ? 'Rechercher une commande, option ou notion...'
                : 'Rechercher un raccourci, touche ou action...'
            }
            className="w-full pl-9 pr-4 py-2 bg-[#0F1122] border-2 border-[#353E6B] rounded-sm text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
          />
        </div>
      </div>

      {/* Sub-Tabs per Domain or OS with System Colors */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 pixel-box-dark rounded-sm mb-4">
        {activeTab === 'commands'
          ? COMMAND_CATEGORIES.map((cat) => {
              const isAll = cat === 'Toutes';
              const theme = getCategoryTheme(cat);
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? isAll
                        ? 'bg-[#38BDF8] text-[#060710] font-bold'
                        : `${theme.activeBgClass} font-bold`
                      : 'text-slate-300 hover:text-white hover:bg-[#232A4A]'
                  }`}
                >
                  {!isAll && (
                    <span
                      className={`w-2 h-2 inline-block shrink-0 ${
                        active ? 'bg-[#060710]' : theme.swatchBgClass
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{cat}</span>
                </button>
              );
            })
          : SHORTCUT_SYSTEMS.map((sys) => {
              const isAll = sys === 'Tous';
              const theme = getShortcutSystemTheme(sys);
              const active = selectedSystem === sys;
              return (
                <button
                  key={sys}
                  type="button"
                  onClick={() => setSelectedSystem(sys)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? isAll
                        ? 'bg-[#FBBF24] text-[#060710] font-bold'
                        : `${theme.activeBgClass} font-bold`
                      : 'text-slate-300 hover:text-white hover:bg-[#232A4A]'
                  }`}
                >
                  {!isAll && (
                    <span
                      className={`w-2 h-2 inline-block shrink-0 ${
                        active ? 'bg-[#060710]' : theme.swatchBgClass
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{sys}</span>
                </button>
              );
            })}
      </div>

      {/* Main Split View: Scrollable Library List + Fixed Detail Card */}
      {activeTab === 'commands' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {filteredCommands.length === 0 ? (
              <div className="pixel-box rounded-sm p-8 text-center text-slate-300">
                Aucune commande trouvée pour cette recherche.
              </div>
            ) : (
              filteredCommands.map((cmd) => {
                const mastery = getCommandMastery(cmd.id);
                const isSelected = selectedCmd?.id === cmd.id;
                const theme = getCategoryTheme(cmd.category);
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => setSelectedCmd(cmd)}
                    className={`w-full text-left p-3.5 rounded-sm border-2 border-l-4 transition-colors cursor-pointer ${
                      isSelected
                        ? `bg-[#232A4A] ${theme.borderClass} shadow-[4px_4px_0px_#060710]`
                        : `bg-[#181B30] border-[#353E6B] hover:border-[#526099]`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 mb-1">
                      <code className={`text-sm font-mono font-semibold ${theme.textClass} truncate`}>
                        {cmd.command}
                      </code>
                      <span className="text-xs font-mono tabular-nums text-[#FBBF24] whitespace-nowrap shrink-0">
                        {mastery}%
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200">{cmd.summary}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                      <span className={`w-2 h-2 inline-block ${theme.swatchBgClass}`} aria-hidden="true" />
                      <span className={`${theme.textClass} font-semibold`}>{cmd.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Niveau {cmd.difficulty}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-5">
            {selectedCmd ? (() => {
              const cmdTheme = getCategoryTheme(selectedCmd.category);
              return (
              <div className={`pixel-box rounded-sm p-5 border-t-4 ${cmdTheme.borderClass}`}>
                <div className="flex items-center gap-2 text-xs text-slate-300 mb-2">
                  <span className={`w-2.5 h-2.5 inline-block ${cmdTheme.swatchBgClass}`} aria-hidden="true" />
                  <BookOpen className={`w-3.5 h-3.5 ${cmdTheme.textClass}`} />
                  <span className={`font-bold ${cmdTheme.textClass}`}>{selectedCmd.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Niveau {selectedCmd.difficulty}</span>
                </div>

                <div className={`p-3 rounded-xs bg-[#090A14] border-2 border-[#2A3257] border-l-4 ${cmdTheme.borderClass} font-mono text-sm sm:text-base ${cmdTheme.textClass} break-all mb-4`}>
                  {selectedCmd.command}
                </div>

                <h2 className="text-sm sm:text-base font-bold text-[#FBBF24] mb-1">
                  Rôle de la commande
                </h2>
                <p className="text-sm text-slate-200 leading-relaxed mb-3">
                  {selectedCmd.summary}
                </p>

                <h3 className="text-xs font-bold text-[#38BDF8] mb-1">
                  Contexte terrain TSSR
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4">
                  {selectedCmd.tssrContext}
                </p>

                <h3 className="text-xs font-bold text-[#38BDF8] mb-2">
                  Anatomie &amp; options
                </h3>
                <div className="space-y-2 mb-5 max-h-56 overflow-y-auto pr-1">
                  {selectedCmd.tokens.map((tk, i) => (
                    <div
                      key={`${tk.token}-${i}`}
                      className="p-2.5 rounded-xs bg-[#0F1122] border border-[#2A3257]"
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <code className="font-mono text-xs font-semibold text-[#38BDF8]">
                          {tk.token}
                        </code>
                        <span className="text-[11px] text-[#FBBF24]">{tk.role}</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {tk.explanation}
                      </p>
                    </div>
                  ))}
                </div>

                {onPracticeCommand && (
                <button
                  type="button"
                  onClick={() => onPracticeCommand(selectedCmd.id)}
                  className="w-full py-2.5 px-4 bg-[#4ADE80] hover:bg-[#22C55E] text-[#060710] font-bold text-sm rounded-xs pixel-btn flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>S'entraîner sur cette commande</span>
                </button>
                )}
              </div>
              );
            })() : (
              <div className="pixel-box rounded-sm p-8 text-center text-slate-300">
                Sélectionnez une commande pour voir sa fiche détaillée.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {filteredShortcuts.length === 0 ? (
              <div className="pixel-box rounded-sm p-8 text-center text-slate-300">
                Aucun raccourci trouvé pour cette recherche.
              </div>
            ) : (
              filteredShortcuts.map((sc) => {
                const mastery = getShortcutMastery(sc.id);
                const isSelected = selectedShortcut?.id === sc.id;
                const scTheme = getShortcutSystemTheme(sc.system);
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setSelectedShortcut(sc)}
                    className={`w-full text-left p-3.5 rounded-sm border-2 border-l-4 transition-colors cursor-pointer ${
                      isSelected
                        ? `bg-[#232A4A] ${scTheme.borderClass} shadow-[4px_4px_0px_#060710]`
                        : 'bg-[#181B30] border-[#353E6B] hover:border-[#526099]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 mb-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {sc.keys.map((k, idx) => (
                          <React.Fragment key={k}>
                            {idx > 0 && <span className="text-[#FBBF24] text-xs font-bold">+</span>}
                            <kbd className={`px-2 py-0.5 rounded-xs bg-[#090A14] border ${scTheme.borderClass} text-[#E0F2FE] font-mono text-xs font-bold`}>
                              {k}
                            </kbd>
                          </React.Fragment>
                        ))}
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[#FBBF24] whitespace-nowrap shrink-0">
                        {mastery}%
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200">{sc.action}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                      <span className={`w-2 h-2 inline-block ${scTheme.swatchBgClass}`} aria-hidden="true" />
                      <span className={`${scTheme.textClass} font-semibold`}>{sc.system}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sc.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Niveau {sc.difficulty}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-5">
            {selectedShortcut ? (() => {
              const scDetailTheme = getShortcutSystemTheme(selectedShortcut.system);
              return (
              <div className={`pixel-box rounded-sm p-5 border-t-4 ${scDetailTheme.borderClass}`}>
                <div className="flex items-center gap-2 text-xs text-slate-300 mb-3">
                  <span className={`w-2.5 h-2.5 inline-block ${scDetailTheme.swatchBgClass}`} aria-hidden="true" />
                  <Keyboard className={`w-3.5 h-3.5 ${scDetailTheme.textClass}`} />
                  <span className={`font-bold ${scDetailTheme.textClass}`}>{selectedShortcut.system}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedShortcut.category}</span>
                </div>

                <div className={`p-4 rounded-xs bg-[#090A14] border-2 border-[#2A3257] border-l-4 ${scDetailTheme.borderClass} flex flex-wrap items-center justify-between gap-3 mb-4`}>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedShortcut.keys.map((k, idx) => (
                      <React.Fragment key={k}>
                        {idx > 0 && <span className="text-[#FBBF24] font-bold">+</span>}
                        <kbd className={`px-3 py-1.5 rounded-xs bg-[#232A4A] border-2 ${scDetailTheme.borderClass} text-[#E0F2FE] font-mono text-sm font-bold shadow-[0_2px_0_#060710]`}>
                          {k}
                        </kbd>
                      </React.Fragment>
                    ))}
                  </div>
                  <code className="text-xs font-mono text-slate-400">
                    {selectedShortcut.arcadeAlias}
                  </code>
                </div>

                <h2 className="text-sm sm:text-base font-bold text-[#FBBF24] mb-1.5">
                  Action du raccourci
                </h2>
                <p className="text-sm text-slate-200 leading-relaxed mb-4">
                  {selectedShortcut.action}
                </p>

                <h3 className="text-xs font-bold text-[#38BDF8] mb-1.5">
                  Pourquoi le retenir en formation TSSR
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
                  {selectedShortcut.explanation}
                </p>

                {onPracticeShortcut && (
                <button
                  type="button"
                  onClick={() => onPracticeShortcut(selectedShortcut.id)}
                  className="w-full py-2.5 px-4 bg-[#FBBF24] hover:bg-[#FDE68A] text-[#060710] font-bold text-sm rounded-xs pixel-btn flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Pratiquer ce raccourci</span>
                </button>
                )}
              </div>
              );
            })() : (
              <div className="pixel-box rounded-sm p-8 text-center text-slate-300">
                Sélectionnez un raccourci pour voir sa fiche détaillée.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
