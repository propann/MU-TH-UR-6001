import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Keyboard,
  Shield,
  Sliders,
  Terminal,
  Wrench,
} from 'lucide-react';
import { ALL_COMMANDS, ALL_SHORTCUTS } from './catalog/index';
import type {
  CommandEntry,
  CommandMastery,
  GameSettings,
  GameView,
  SessionLogEntry,
  ShortcutMastery,
} from './engine/types';
import { soundFx } from './audio/soundFx';
import { ARCADE_PROFILES, loadArcadeProfile, saveArcadeProfile, type ArcadeProfileId } from './themes/profiles';
import { arcadeAudio } from './audio/arcadeAudio';
import type { ArcadeEvent } from './audio/strudelPatterns';
import { STRUDEL_SYMPHONIES } from './audio/strudelSymphonies';

// Handle de recette : sources des 12 symphonies pour validation individuelle (LOT 5).
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__STRUDEL_SYMPHONIES__ = STRUDEL_SYMPHONIES;
}

const VIEW_EVENT: Record<GameView, ArcadeEvent> = {
  MAIN_MENU: 'menu',
  ARCADE: 'game-start',
  DRILL: 'game-start',
  SHORTCUTS: 'game-start',
  SCENARIOS: 'boss',
  ENCYCLOPEDIA: 'menu',
  PROFILE: 'victory',
  SETTINGS: 'pause',
};
import { musicPlayer } from './audio/musicPlayer';
import { ArcadeDefenseGame } from './games/ArcadeDefenseGame';
import { MuscleMemoryDrill } from './games/MuscleMemoryDrill';
import { ShortcutTrainer } from './games/ShortcutTrainer';
import { ScenarioLab } from './scenarios/ScenarioLab';
import { EncyclopediaView } from './catalog/EncyclopediaView';
import { PlayerProfileView } from './scores/PlayerProfileView';
import { SettingsMenuView } from './engine/SettingsMenuView';
import { MusicBar } from './audio/MusicBar';

/**
 * @file App.tsx
 * @description Point d'entrée principal de **TR9 Command Arena (Azoth Création)**.
 * Orchestre la navigation 16-bit multi-vues, la persistance locale (`localStorage`),
 * le calcul XP/niveaux du joueur et le pilotage du lecteur audio MP3.
 */

const STORAGE_MASTERY_KEY = 'tr9_tssr_mastery_v1';
const STORAGE_SHORTCUT_MASTERY_KEY = 'tr9_tssr_shortcut_mastery_v1';
const STORAGE_SESSIONS_KEY = 'tr9_tssr_sessions_v1';
const STORAGE_SETTINGS_KEY = 'tr9_tssr_settings_v2';

/** Paramètres par défaut appliqués lors du premier lancement (clavier AZERTY FR). */
const DEFAULT_SETTINGS: GameSettings = {
  keyboardLayout: 'AZERTY',
  arcadeSpeed: 1.0,
  soundMuted: false,
  simulateSuperWithAlt: true,
  musicEnabled: true,
  musicVolume: 0.45,
  audioLatencyMs: 0,
};

/**
 * Composant racine de l'application TR9 Command Arena.
 * Centralise les decks de commandes, les statistiques de maîtrise et le routage par vue.
 */
export default function App() {
  const [view, setView] = useState<GameView>('MAIN_MENU');
  // ARCADE-01 LOT 3 : profil graphique de la salle (indépendant du catalogue pédagogique).
  const [profile, setProfile] = useState<ArcadeProfileId>(() => loadArcadeProfile());

  // ARCADE-01 LOT 4 : audio — déblocage UNIQUEMENT après une interaction utilisateur,
  // puis événement sonore par vue. STOP interdit toute relance automatique.
  useEffect(() => {
    const unlock = () => { void arcadeAudio.unlock().then(() => { void arcadeAudio.play(VIEW_EVENT[view]); }); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [view]);
  useEffect(() => { arcadeAudio.play(VIEW_EVENT[view]); }, [view]);
  const [drillInitialId, setDrillInitialId] = useState<string | null>(null);
  const [shortcutInitialId, setShortcutInitialId] = useState<string | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GameSettings>;
        return {
          keyboardLayout: parsed.keyboardLayout === 'QWERTY' ? 'QWERTY' : 'AZERTY',
          arcadeSpeed:
            typeof parsed.arcadeSpeed === 'number'
              ? Math.min(2.5, Math.max(0.3, parsed.arcadeSpeed))
              : 1.0,
          soundMuted: Boolean(parsed.soundMuted),
          simulateSuperWithAlt:
            typeof parsed.simulateSuperWithAlt === 'boolean'
              ? parsed.simulateSuperWithAlt
              : true,
          musicEnabled:
            typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
          musicVolume:
            typeof parsed.musicVolume === 'number'
              ? Math.min(1, Math.max(0, parsed.musicVolume))
              : 0.45,
          audioLatencyMs:
            typeof parsed.audioLatencyMs === 'number'
              ? Math.min(500, Math.max(0, parsed.audioLatencyMs))
              : 0,
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

  const [masteryMap, setMasteryMap] = useState<Record<string, CommandMastery>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_MASTERY_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [shortcutMastery, setShortcutMastery] = useState<Record<string, ShortcutMastery>>(
    () => {
      try {
        const raw = localStorage.getItem(STORAGE_SHORTCUT_MASTERY_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    }
  );

  const [sessionLogs, setSessionLogs] = useState<SessionLogEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SESSIONS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    soundFx.muted = settings.soundMuted;
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    musicPlayer.setVolume(settings.musicVolume);
    if (settings.musicEnabled) {
      musicPlayer.play();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MASTERY_KEY, JSON.stringify(masteryMap));
    } catch {
      // ignore
    }
  }, [masteryMap]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_SHORTCUT_MASTERY_KEY,
        JSON.stringify(shortcutMastery)
      );
    } catch {
      // ignore
    }
  }, [shortcutMastery]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(sessionLogs));
    } catch {
      // ignore
    }
  }, [sessionLogs]);

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const allCommands = useMemo<CommandEntry[]>(() => {
    // Les fiches Cisco et du pack TSSR remplacent les anciennes fiches de même
    // identifiant (net-cisco-*), qui changent ainsi de thème sans perte de progression.
    const newCards = [...ALL_COMMANDS, ...ALL_COMMANDS];
    const replacedIds = new Set(newCards.map((c) => c.id));
    return [
      ...ALL_COMMANDS.filter((c) => !replacedIds.has(c.id)),
      ...ALL_COMMANDS,
      ...ALL_COMMANDS.filter((c) => !replacedIds.has(c.id)),
      ...newCards,
    ];
  }, []);

  const handleRecordResult = (
    commandId: string,
    success: boolean,
    wpm: number,
    charErrors: Record<string, number>
  ) => {
    setMasteryMap((prev) => {
      const existing = prev[commandId] ?? {
        commandId,
        attempts: 0,
        successes: 0,
        errors: 0,
        bestWpm: 0,
        lastPracticed: Date.now(),
        charErrors: {},
      };

      const mergedChars = { ...existing.charErrors };
      for (const [ch, count] of Object.entries(charErrors)) {
        mergedChars[ch] = (mergedChars[ch] || 0) + count;
      }

      return {
        ...prev,
        [commandId]: {
          commandId,
          attempts: existing.attempts + 1,
          successes: existing.successes + (success ? 1 : 0),
          errors: existing.errors + (success ? 0 : 1),
          bestWpm: Math.max(existing.bestWpm, wpm),
          lastPracticed: Date.now(),
          charErrors: mergedChars,
        },
      };
    });
  };

  const handleRecordShortcut = (shortcutId: string, success: boolean) => {
    setShortcutMastery((prev) => {
      const existing = prev[shortcutId] ?? {
        shortcutId,
        attempts: 0,
        successes: 0,
        errors: 0,
        lastPracticed: Date.now(),
      };
      return {
        ...prev,
        [shortcutId]: {
          shortcutId,
          attempts: existing.attempts + 1,
          successes: existing.successes + (success ? 1 : 0),
          errors: existing.errors + (success ? 0 : 1),
          lastPracticed: Date.now(),
        },
      };
    });
  };

  const handleAddSessionLog = (entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => {
    setSessionLogs((prev) => [
      {
        id: `ses-${Date.now()}`,
        timestamp: Date.now(),
        ...entry,
      },
      ...prev.slice(0, 29),
    ]);
  };

  const handleResetStats = () => {
    setMasteryMap({});
    setShortcutMastery({});
    setSessionLogs([]);
  };

  const stats = useMemo(() => {
    const entries = Object.values(masteryMap);
    const scEntries = Object.values(shortcutMastery);
    const masteredCmds = entries.filter((m) => m.successes >= 2).length;
    const masteredSc = scEntries.filter((m) => m.successes >= 2).length;
    const totalSuccesses =
      entries.reduce((s, m) => s + m.successes, 0) +
      scEntries.reduce((s, m) => s + m.successes, 0);
    const xp = masteredCmds * 40 + masteredSc * 30 + totalSuccesses * 10;
    const level = Math.floor(xp / 250) + 1;
    const bestWpm = entries.reduce((max, m) => Math.max(max, m.bestWpm), 0);
    return {
      level,
      xp,
      masteredCount: masteredCmds + masteredSc,
      bestWpm,
      totalItems: allCommands.length + ALL_SHORTCUTS.length,
    };
  }, [masteryMap, shortcutMastery, allCommands.length]);

  const navItems: Array<{ id: GameView; label: string; matches?: GameView[] }> = [
    {
      id: 'MAIN_MENU',
      label: 'Bibliothèque',
      matches: ['MAIN_MENU', 'ENCYCLOPEDIA'],
    },
    { id: 'ARCADE', label: 'Arcade' },
    {
      id: 'DRILL',
      label: 'Entraînement',
      matches: ['DRILL', 'SHORTCUTS'],
    },
    { id: 'SCENARIOS', label: 'Missions' },
    { id: 'PROFILE', label: 'Joueur' },
  ];

  const isTrainingSection = view === 'DRILL' || view === 'SHORTCUTS';

  return (
    <div data-profile={profile} className="min-h-screen flex flex-col bg-[#0D0E1B] text-[#F1F5F9]">
      {/* 3-Zone Game Top Bar */}
      <header className="border-b-2 border-[#353E6B] bg-[#131629] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('MAIN_MENU')}
            className="font-display text-sm sm:text-base font-bold tracking-tight text-[#FBBF24] hover:text-[#FDE68A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            TR9 Command Arena
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const active = item.matches
                ? item.matches.includes(view)
                : view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#FBBF24] text-[#FBBF24] font-bold'
                      : 'border-transparent text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Profil graphique"
              title="Profil graphique de la salle d'arcade (indépendant du catalogue pédagogique)"
              value={profile}
              onChange={(e) => { const p = e.target.value as ArcadeProfileId; setProfile(p); saveArcadeProfile(p); }}
              className="px-2 py-1.5 text-xs font-bold rounded-xs border-2 border-[#353E6B] bg-[#131629] text-slate-200 cursor-pointer"
            >
              {ARCADE_PROFILES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <button
              type="button"
              onClick={() => setView('SETTINGS')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'SETTINGS'
                  ? 'bg-[#4ADE80] text-[#060710]'
                  : 'bg-[#FBBF24] hover:bg-[#FDE68A] text-[#060710]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Réglages</span>
            </button>
          </div>
        </div>

        <div className="md:hidden border-t border-[#2A3257] px-4 py-1.5 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {navItems.map((item) => {
            const active = item.matches
              ? item.matches.includes(view)
              : view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 ${
                  active ? 'text-[#FBBF24] font-bold' : 'text-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Sub-navigation bar inside Training Modes */}
      {isTrainingSection && (
        <div className="border-b-2 border-[#2A3257] bg-[#0F1122]">
          <div className="max-w-5xl mx-auto px-6 py-2 flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setView('DRILL')}
              className={`px-3.5 py-1.5 rounded-xs text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'DRILL'
                  ? 'bg-[#38BDF8] text-[#060710]'
                  : 'text-slate-300 hover:text-white hover:bg-[#181B30]'
              }`}
            >
              Commandes ({allCommands.length})
            </button>
            <button
              type="button"
              onClick={() => setView('SHORTCUTS')}
              className={`px-3.5 py-1.5 rounded-xs text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'SHORTCUTS'
                  ? 'bg-[#FBBF24] text-[#060710]'
                  : 'text-slate-300 hover:text-white hover:bg-[#181B30]'
              }`}
            >
              Raccourcis OS ({ALL_SHORTCUTS.length})
            </button>
          </div>
        </div>
      )}

      {/* Single-Screen Game Viewport */}
      <main className="flex-1">
        {(view === 'MAIN_MENU' || view === 'ENCYCLOPEDIA') && (
          <div className="max-w-7xl mx-auto px-6 py-5 space-y-5">
            {/* Compact 16-Bit Game Launch Bar & Player Telemetry */}
            <div className="pixel-box rounded-sm p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setView('ARCADE')}
                  className="px-4 py-2 rounded-xs bg-[#4ADE80] hover:bg-[#22C55E] text-[#060710] font-bold text-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Arcade (10 Niveaux)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('DRILL')}
                  className="px-3.5 py-2 rounded-xs bg-[#0F1122] hover:bg-[#232A4A] border-2 border-[#353E6B] text-slate-100 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Entraîner Commandes</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('SHORTCUTS')}
                  className="px-3.5 py-2 rounded-xs bg-[#0F1122] hover:bg-[#232A4A] border-2 border-[#353E6B] text-slate-100 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Keyboard className="w-3.5 h-3.5 text-[#FBBF24]" />
                  <span>Entraîner Raccourcis</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('SCENARIOS')}
                  className="px-3.5 py-2 rounded-xs bg-[#0F1122] hover:bg-[#232A4A] border-2 border-[#353E6B] text-slate-100 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Missions TSSR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('PROFILE')}
                  className="px-3.5 py-2 rounded-xs bg-[#0F1122] hover:bg-[#232A4A] border-2 border-[#353E6B] text-slate-100 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 text-[#FBBF24]" />
                  <span>Fiche Joueur</span>
                </button>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-300 shrink-0">
                <span>
                  <strong className="text-[#FBBF24]">Niv. {stats.level}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Record <strong className="text-[#38BDF8]">{stats.bestWpm} MPM</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Maîtrise{' '}
                  <strong className="text-[#4ADE80]">
                    {stats.masteredCount}/{stats.totalItems}
                  </strong>
                </span>
              </div>
            </div>

            {/* Full Tabbed Documentation Library: Commands & Shortcuts */}
            <EncyclopediaView
              compactHeader
              commands={allCommands}
              masteryMap={masteryMap}
              shortcutMastery={shortcutMastery}
              onPracticeCommand={(cmdId) => {
                setDrillInitialId(cmdId);
                setView('DRILL');
              }}
              onPracticeShortcut={(scId) => {
                setShortcutInitialId(scId);
                setView('SHORTCUTS');
              }}
            />
          </div>
        )}

        {view === 'ARCADE' && (
          <ArcadeDefenseGame
            commands={allCommands}
            speedMultiplier={settings.arcadeSpeed}
            onSpeedChange={(arcadeSpeed) => updateSettings({ arcadeSpeed })}
            audioLatencyMs={settings.audioLatencyMs}
            soundMuted={settings.soundMuted}
            onToggleMute={() =>
              updateSettings({ soundMuted: !settings.soundMuted })
            }
            onOpenSettings={() => setView('SETTINGS')}
            onRecordResult={handleRecordResult}
            onSessionComplete={(sum) =>
              handleAddSessionLog({ mode: 'Arcade', ...sum })
            }
          />
        )}

        {view === 'DRILL' && (
          <MuscleMemoryDrill
            commands={allCommands}
            masteryMap={masteryMap}
            initialCommandId={drillInitialId}
            layout={settings.keyboardLayout}
            soundMuted={settings.soundMuted}
            onToggleMute={() =>
              updateSettings({ soundMuted: !settings.soundMuted })
            }
            onRecordResult={handleRecordResult}
          />
        )}

        {view === 'SHORTCUTS' && (
          <ShortcutTrainer
            shortcutMastery={shortcutMastery}
            simulateSuperWithAlt={settings.simulateSuperWithAlt}
            onRecordShortcut={handleRecordShortcut}
            initialShortcutId={shortcutInitialId}
          />
        )}

        {view === 'SCENARIOS' && <ScenarioLab />}

        {view === 'PROFILE' && (
          <PlayerProfileView
            commands={allCommands}
            masteryMap={masteryMap}
            shortcutMastery={shortcutMastery}
            sessionLogs={sessionLogs}
            onPracticeCommand={(cmdId) => {
              setDrillInitialId(cmdId);
              setView('DRILL');
            }}
            onPracticeShortcut={(scId) => {
              setShortcutInitialId(scId);
              setView('SHORTCUTS');
            }}
            onResetStats={handleResetStats}
          />
        )}

        {view === 'SETTINGS' && (
          <SettingsMenuView
            settings={settings}
            onUpdateSettings={updateSettings}
            onResetStats={handleResetStats}
            onBackToMenu={() => setView('MAIN_MENU')}
          />
        )}
      </main>

      <footer className="border-t-2 border-[#2A3257] bg-[#0F1122] py-3 px-6 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 sm:pr-72">
          <span className="font-medium text-slate-300">
            <span className="font-display text-[#FBBF24]">Azoth Création</span>
            {' · '}TR9 Command Arena
          </span>
          <span>
            Édition 16-Bit TSSR · {allCommands.length} commandes ·{' '}
            {ALL_SHORTCUTS.length} raccourcis · Portable sans installation
          </span>
        </div>
      </footer>

      <MusicBar
        musicEnabled={settings.musicEnabled}
        musicVolume={settings.musicVolume}
        onUpdateMusicSettings={updateSettings}
      />
    </div>
  );
}
