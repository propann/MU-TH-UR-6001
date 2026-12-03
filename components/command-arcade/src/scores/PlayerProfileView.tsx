import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Keyboard,
  Play,
  RotateCcw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { ALL_SHORTCUTS } from '../catalog/index';
import type {
  CommandEntry,
  CommandMastery,
  SessionLogEntry,
  ShortcutMastery,
} from '../engine/types';
import {
  getCategoryTheme,
  getShortcutSystemTheme,
} from '../themes/systemThemes';

/**
 * @file PlayerProfileView.tsx
 * @description Tableau de bord de progression du joueur (XP, grade TSSR,
 * MPM/précision, touches faibles et éléments prioritaires à travailler).
 */

interface PlayerProfileViewProps {
  commands: CommandEntry[];
  masteryMap: Record<string, CommandMastery>;
  shortcutMastery: Record<string, ShortcutMastery>;
  sessionLogs: SessionLogEntry[];
  // GAMMA-02 LOT 02 : optionnels — masqués si non fournis (navigation retirée).
  onPracticeCommand?: (commandId: string) => void;
  onPracticeShortcut?: (shortcutId: string) => void;
  onResetStats: () => void;
}

/** Affiche le profil RPG et les analyses de maîtrise par domaine système. */
export const PlayerProfileView: React.FC<PlayerProfileViewProps> = ({
  commands,
  masteryMap,
  shortcutMastery,
  sessionLogs,
  onPracticeCommand,
  onPracticeShortcut,
  onResetStats,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const summary = useMemo(() => {
    const cmdValues = Object.values(masteryMap);
    const scValues = Object.values(shortcutMastery);

    const totalAttempts =
      cmdValues.reduce((s, m) => s + m.attempts, 0) +
      scValues.reduce((s, m) => s + m.attempts, 0);
    const totalSuccesses =
      cmdValues.reduce((s, m) => s + m.successes, 0) +
      scValues.reduce((s, m) => s + m.successes, 0);

    const masteredCommands = cmdValues.filter((m) => m.successes >= 2).length;
    const masteredShortcuts = scValues.filter((m) => m.successes >= 2).length;

    const wpmList = cmdValues.filter((m) => m.bestWpm > 0).map((m) => m.bestWpm);
    const bestWpm = wpmList.length > 0 ? Math.max(...wpmList) : 0;
    const avgWpm =
      wpmList.length > 0
        ? Math.round(wpmList.reduce((a, b) => a + b, 0) / wpmList.length)
        : 0;

    const globalAccuracy =
      totalAttempts > 0 ? Math.round((totalSuccesses / totalAttempts) * 100) : 100;

    const xp = masteredCommands * 40 + masteredShortcuts * 30 + totalSuccesses * 10;
    const level = Math.floor(xp / 250) + 1;
    const xpInLevel = xp % 250;

    const rankTitle =
      level >= 8
        ? 'Architecte Systèmes & Omarchy'
        : level >= 5
        ? 'Administrateur TSSR Confirmé'
        : level >= 3
        ? 'Technicien Réseau & CLI'
        : 'Opérateur Terminal Junior';

    return {
      totalAttempts,
      totalSuccesses,
      masteredCommands,
      masteredShortcuts,
      bestWpm,
      avgWpm,
      globalAccuracy,
      xp,
      level,
      xpInLevel,
      rankTitle,
    };
  }, [masteryMap, shortcutMastery]);

  const weakCharacters = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.values(masteryMap).forEach((m) => {
      Object.entries(m.charErrors || {}).forEach(([ch, count]) => {
        counts[ch] = (counts[ch] || 0) + count;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [masteryMap]);

  const domainBreakdown = useMemo(() => {
    const categories = new Map<
      string,
      { total: number; mastered: number; errors: number; attempts: number }
    >();

    commands.forEach((cmd) => {
      const prev = categories.get(cmd.category) ?? {
        total: 0,
        mastered: 0,
        errors: 0,
        attempts: 0,
      };
      const m = masteryMap[cmd.id];
      prev.total += 1;
      if (m) {
        prev.attempts += m.attempts;
        prev.errors += m.errors;
        if (m.successes >= 2) prev.mastered += 1;
      }
      categories.set(cmd.category, prev);
    });

    ALL_SHORTCUTS.forEach((sc) => {
      const key = `Raccourcis · ${sc.system}`;
      const prev = categories.get(key) ?? {
        total: 0,
        mastered: 0,
        errors: 0,
        attempts: 0,
      };
      const m = shortcutMastery[sc.id];
      prev.total += 1;
      if (m) {
        prev.attempts += m.attempts;
        prev.errors += m.errors;
        if (m.successes >= 2) prev.mastered += 1;
      }
      categories.set(key, prev);
    });

    return Array.from(categories.entries())
      .map(([name, data]) => {
        const pct = data.total > 0 ? Math.round((data.mastered / data.total) * 100) : 0;
        const errorRate =
          data.attempts > 0 ? Math.round((data.errors / data.attempts) * 100) : 0;
        return { name, ...data, pct, errorRate };
      })
      .sort((a, b) => a.pct - b.pct || b.errorRate - a.errorRate);
  }, [commands, masteryMap, shortcutMastery]);

  const priorityCommands = useMemo(() => {
    return commands
      .map((cmd) => {
        const m = masteryMap[cmd.id];
        const score = m ? m.errors * 3 - m.successes : 0;
        return { cmd, m, score };
      })
      .filter((x) => !x.m || x.m.errors > 0 || x.m.successes < 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [commands, masteryMap]);

  const priorityShortcuts = useMemo(() => {
    return ALL_SHORTCUTS.map((sc) => {
      const m = shortcutMastery[sc.id];
      const score = m ? m.errors * 3 - m.successes : 0;
      return { sc, m, score };
    })
      .filter((x) => !x.m || x.m.errors > 0 || x.m.successes < 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [shortcutMastery]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Player RPG Header Card */}
      <div className="pixel-box rounded-sm p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xs bg-[#FBBF24]/15 border-2 border-[#FBBF24] flex items-center justify-center shrink-0">
            <Award className="w-7 h-7 text-[#FBBF24]" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#38BDF8]">
              Fiche Joueur · Niveau {summary.level}
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#FBBF24] mt-0.5">
              {summary.rankTitle}
            </h1>
            <div className="mt-2.5 flex items-center gap-3">
              <div className="w-48 h-3 bg-[#090A14] border border-[#353E6B] overflow-hidden">
                <div
                  className="h-full bg-[#4ADE80] transition-all"
                  style={{ width: `${(summary.xpInLevel / 250) * 100}%` }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-300">
                {summary.xp} XP ({summary.xpInLevel}/250)
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-3.5 py-2 rounded-xs bg-[#0F1122] border-2 border-[#353E6B] hover:border-[#F43F5E] text-xs text-slate-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Réinitialiser mes stats</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-[#F43F5E]/15 border-2 border-[#F43F5E] rounded-xs px-3 py-1.5">
              <span className="text-xs text-[#FECDD3]">Confirmer remise à zéro ?</span>
              <button
                type="button"
                onClick={() => {
                  onResetStats();
                  setConfirmReset(false);
                }}
                className="px-2.5 py-1 rounded-xs bg-[#F43F5E] text-white text-xs font-bold cursor-pointer"
              >
                Oui
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 rounded-xs bg-[#232A4A] text-slate-200 text-xs cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4 Global KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="pixel-box rounded-sm p-5">
          <div className="text-xs text-slate-400">Record / Vitesse moy.</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#38BDF8] mt-1">
            {summary.bestWpm}{' '}
            <span className="text-sm text-slate-400">/ {summary.avgWpm} MPM</span>
          </div>
        </div>
        <div className="pixel-box rounded-sm p-5">
          <div className="text-xs text-slate-400">Précision globale</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#4ADE80] mt-1">
            {summary.globalAccuracy}%
          </div>
        </div>
        <div className="pixel-box rounded-sm p-5">
          <div className="text-xs text-slate-400">Commandes maîtrisées</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-slate-100 mt-1">
            {summary.masteredCommands} / {commands.length}
          </div>
        </div>
        <div className="pixel-box rounded-sm p-5">
          <div className="text-xs text-slate-400">Raccourcis maîtrisés</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#FBBF24] mt-1">
            {summary.masteredShortcuts} / {ALL_SHORTCUTS.length}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 pixel-box rounded-sm p-6">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="w-5 h-5 text-[#38BDF8]" />
            <h2 className="text-base md:text-lg font-bold text-[#FBBF24]">
              Maîtrise par domaine &amp; système
            </h2>
          </div>
          <p className="text-xs text-slate-300 mb-5">
            Classés du plus prioritaire à travailler au plus solide.
          </p>

          <div className="space-y-4">
            {domainBreakdown.map((dom) => {
              const theme = getCategoryTheme(dom.name);
              const statusLabel =
                dom.pct >= 75
                  ? 'Solide'
                  : dom.pct >= 30
                  ? 'En progression'
                  : 'À travailler';
              return (
                <div key={dom.name}>
                  <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
                    <span className="font-semibold text-slate-100 flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 inline-block shrink-0 ${theme.swatchBgClass}`}
                        aria-hidden="true"
                      />
                      <span className={theme.textClass}>{dom.name}</span>
                    </span>
                    <div className="flex items-center gap-2 font-mono tabular-nums text-slate-300">
                      <span>
                        {dom.mastered}/{dom.total} ({dom.pct}%)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          dom.pct >= 75
                            ? 'text-[#4ADE80]'
                            : dom.pct >= 30
                            ? 'text-[#FBBF24]'
                            : 'text-[#FB7185]'
                        }
                      >
                        {statusLabel}
                      </span>
                    </div>
                  </div>
                  <div className="h-3 bg-[#090A14] border border-[#2A3257] overflow-hidden">
                    <div
                      className={`h-full transition-all ${theme.swatchBgClass}`}
                      style={{ width: `${Math.max(dom.pct, 3)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="pixel-box rounded-sm p-6">
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className="w-5 h-5 text-[#FBBF24]" />
              <h2 className="text-base md:text-lg font-bold text-[#FBBF24]">
                Touches &amp; symboles difficiles
              </h2>
            </div>
            <p className="text-xs text-slate-300 mb-4">
              Caractères sur lesquels vous faites le plus d’erreurs de frappe.
            </p>

            {weakCharacters.length === 0 ? (
              <div className="p-4 rounded-xs bg-[#0F1122] border border-[#2A3257] text-xs text-slate-300">
                Aucune erreur enregistrée pour le moment. Lancez quelques parties pour détecter vos touches faibles (ex: <code className="text-[#38BDF8]">|</code>, <code className="text-[#38BDF8]">-</code>, <code className="text-[#38BDF8]">/</code>).
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {weakCharacters.map(([ch, count]) => (
                  <div
                    key={ch}
                    className="p-3 rounded-xs bg-[#0F1122] border border-[#2A3257] flex items-center justify-between"
                  >
                    <kbd className="px-2.5 py-1 rounded-xs bg-[#F43F5E]/20 border border-[#F43F5E] font-mono text-sm font-bold text-[#FECDD3]">
                      {ch === ' ' ? 'Espace' : ch}
                    </kbd>
                    <span className="text-xs font-mono tabular-nums text-slate-300">
                      {count} erreur(s)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pixel-box rounded-sm p-6">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-5 h-5 text-[#4ADE80]" />
              <h2 className="text-base md:text-lg font-bold text-[#FBBF24]">
                Activité récente
              </h2>
            </div>

            {sessionLogs.length === 0 ? (
              <p className="text-xs text-slate-300">
                Vos dernières parties Arcade, Entraînement et Raccourcis apparaîtront ici.
              </p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {sessionLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xs bg-[#0F1122] border border-[#2A3257] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="text-slate-100 font-medium truncate">
                        {log.mode} · {log.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(log.timestamp).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-[#38BDF8] shrink-0 font-bold">
                      {log.wpm ? `${log.wpm} MPM · ` : ''}
                      {log.accuracy}%
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="pixel-box rounded-sm p-6">
          <div className="flex items-center gap-2 mb-1">
            <Target className="w-5 h-5 text-[#38BDF8]" />
            <h2 className="text-base md:text-lg font-bold text-[#FBBF24]">
              Commandes prioritaires à travailler
            </h2>
          </div>
          <p className="text-xs text-slate-300 mb-4">
            Ciblez directement les commandes non maîtrisées ou sujettes aux fautes.
          </p>

          <div className="space-y-2.5">
            {priorityCommands.map(({ cmd, m }) => {
              const cmdTheme = getCategoryTheme(cmd.category);
              return (
              <div
                key={cmd.id}
                className={`p-3.5 rounded-xs bg-[#0F1122] border border-[#2A3257] border-l-4 ${cmdTheme.borderClass} flex items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <code className={`font-mono text-xs sm:text-sm font-bold ${cmdTheme.textClass} block truncate`}>
                    {cmd.command}
                  </code>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">
                    <span className={cmdTheme.textClass}>{cmd.category}</span> ·{' '}
                    {m
                      ? `${m.successes} réussite(s), ${m.errors} erreur(s)`
                      : 'Pas encore pratiquée'}
                  </div>
                </div>
                {onPracticeCommand && (
                <button
                  type="button"
                  onClick={() => onPracticeCommand(cmd.id)}
                  className="px-3 py-1.5 rounded-xs bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#060710] text-xs font-bold pixel-btn flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Travailler</span>
                </button>
                )}
              </div>
              );
            })}
          </div>
        </div>

        <div className="pixel-box rounded-sm p-6">
          <div className="flex items-center gap-2 mb-1">
            <Keyboard className="w-5 h-5 text-[#FBBF24]" />
            <h2 className="text-base md:text-lg font-bold text-[#FBBF24]">
              Raccourcis Omarchy &amp; OS à ancrer
            </h2>
          </div>
          <p className="text-xs text-slate-300 mb-4">
            Raccourcis claviers prioritaires pour gagner en fluidité sur Omarchy, Linux, Windows et macOS.
          </p>

          <div className="space-y-2.5">
            {priorityShortcuts.map(({ sc, m }) => {
              const scTheme = getShortcutSystemTheme(sc.system);
              return (
              <div
                key={sc.id}
                className={`p-3.5 rounded-xs bg-[#0F1122] border border-[#2A3257] border-l-4 ${scTheme.borderClass} flex items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <kbd className={`font-mono text-xs font-bold ${scTheme.textClass}`}>
                      {sc.keys.join(' + ')}
                    </kbd>
                    <span className="text-xs text-slate-400 truncate">
                      {sc.system}
                    </span>
                  </div>
                  <div className="text-xs text-slate-200 mt-0.5 truncate">
                    {sc.action}{' '}
                    {m && (
                      <span className="text-slate-400">
                        ({m.successes} OK / {m.errors} err)
                      </span>
                    )}
                  </div>
                </div>
                {onPracticeShortcut && (
                <button
                  type="button"
                  onClick={() => onPracticeShortcut(sc.id)}
                  className="px-3 py-1.5 rounded-xs bg-[#FBBF24] hover:bg-[#FDE68A] text-[#060710] text-xs font-bold pixel-btn flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Travailler</span>
                </button>
                )}
              </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
