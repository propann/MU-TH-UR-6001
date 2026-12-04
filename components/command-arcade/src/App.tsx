import React, { useEffect, useMemo, useState } from 'react';

import {
  Award,
  Home,
  Shield,
  Sliders,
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

import { STRUDEL_SYMPHONIES } from './audio/strudelSymphonies';

// Handle de recette : sources des 12 symphonies pour validation individuelle (LOT 5).
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__STRUDEL_SYMPHONIES__ = STRUDEL_SYMPHONIES;
  // GAMMA-02 qualification : accès lecture seule au son pour la recette automatisée.
  (window as unknown as Record<string, unknown>).__arcadeSound__ = { music: musicPlayer, fx: soundFx };
}

import { musicPlayer } from './audio/musicPlayer';

import { ArcadeDefenseGame } from './games/ArcadeDefenseGame';

import { EncyclopediaView } from './catalog/EncyclopediaView';

import { PlayerProfileView } from './scores/PlayerProfileView';

import { SettingsMenuView } from './engine/SettingsMenuView';

import { MusicBar } from './audio/MusicBar';

import { ArcadeCenter } from './arcade/ArcadeCenter';

import { PlannedSystemView } from './arcade/PlannedSystemView';

import { ARCADE_SYSTEM_BY_ID, type ArcadeSystemId } from './arcade/systems';

import { NEXT_COUNT_DEFAULT } from './engine/nextQueue';

/**
 * @file App.tsx
 * @description Point d'entrée de **MOTHER ARCADE CENTER** (GAMMA-02).
 *
 * Le sélecteur 2x2 est la vue racine : Command Arcade (jouable), Network Rescue,
 * Game Boy/GBC et GBA (planifiés, sans simulation). Command Arcade V2 conserve
 * Bibliothèque, Arcade, Réglages, scores/progression et les 12 musiques.
 * Un seul système actif à la fois ; au retour au sélecteur, boucles de jeu,
 * événements clavier et son sont arrêtés proprement.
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
  musicEnabled: false,
  musicVolume: 0.45,
  audioLatencyMs: 0,
  nextCount: NEXT_COUNT_DEFAULT,
};

/**
 * Composant racine du Mother Arcade Center.
 * Orchestre la sélection du système, la persistance locale (`localStorage`),
 * les statistiques du joueur et l'arrêt propre de l'audio hors jeu.
 */
export default function App() {
  // GAMMA-02 LOT 01 : le sélecteur Mother Arcade Center est la vue racine.
  const [view, setView] = useState<GameView>('ARCADE_CENTER');
  // ARCADE-01 LOT 3 : profil graphique de la salle (indépendant du catalogue pédagogique).
  const [profile, setProfile] = useState<ArcadeProfileId>(() => loadArcadeProfile());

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
            typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : false,
          musicVolume:
            typeof parsed.musicVolume === 'number'
              ? Math.min(1, Math.max(0, parsed.musicVolume))
              : 0.45,
          audioLatencyMs:
            typeof parsed.audioLatencyMs === 'number'
              ? Math.min(500, Math.max(0, parsed.audioLatencyMs))
              : 0,
          nextCount:
            typeof parsed.nextCount === 'number'
              ? Math.min(5, Math.max(0, Math.round(parsed.nextCount)))
              : NEXT_COUNT_DEFAULT,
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

  // GAMMA-02 LOT 01 : un seul système actif à la fois ; hors du jeu, on arrête
  // proprement la musique et les effets (aucun son résiduel au retour au sélecteur).
  useEffect(() => {
    if (view !== 'ARCADE') {
      musicPlayer.pause();
      soundFx.stopAll();
    }
  }, [view]);

  useEffect(() => {
    const stop = () => { musicPlayer.pause(); soundFx.stopAll(); };
    window.addEventListener('pagehide', stop);
    return () => { window.removeEventListener('pagehide', stop); stop(); };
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

  const allCommands = useMemo<CommandEntry[]>(() =>
    Array.from(new Map(ALL_COMMANDS.map(c => [c.id, c])).values()), []);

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

  // GAMMA-02 LOT 02/03 : navigation réduite — Entraînement, Missions et Logs
  // sont retirés de la navigation de Command Arcade (contenu préservé pour
  // Network Rescue, non détruit).
  const navItems: Array<{ id: GameView; label: string; matches?: GameView[] }> = [
    {
      id: 'MAIN_MENU',
      label: 'Bibliothèque',
      matches: ['MAIN_MENU', 'ENCYCLOPEDIA'],
    },
    { id: 'ARCADE', label: 'Arcade' },
  ];

  const goCenter = () => setView('ARCADE_CENTER');

  const launchSystem = (id: ArcadeSystemId) => {
    if (id === 'command-arcade') setView('ARCADE');
    else if (id === 'network-rescue') setView('NETWORK_RESCUE');
    else if (id === 'gameboy') setView('GAMEBOY');
    else if (id === 'gba') setView('GBA');
  };

  const showGameChrome = view === 'MAIN_MENU' || view === 'ENCYCLOPEDIA' || view === 'ARCADE' || view === 'PROFILE' || view === 'SETTINGS';

  return (
    // GAMMA-02 LOT 03 : hauteur de fenêtre définie pendant le combat → aucun
    // défilement de page possible en partie (les autres vues restent scrollables).
    <div data-profile={profile} className={`${view === 'ARCADE' ? 'h-screen overflow-hidden' : 'min-h-screen'} flex flex-col bg-[#0D0E1B] text-[#F1F5F9]`}>
      {/* Barre supérieure compacte */}
      {showGameChrome && (
        <header className="border-b-2 border-[#353E6B] bg-[#131629] sticky top-0 z-40">
          <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={goCenter}
              title="Retour au Mother Arcade Center"
              className="font-display text-sm sm:text-base font-bold tracking-tight text-[#FBBF24] hover:text-[#FDE68A] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
            >
              <Home className="w-4 h-4" />
              Mother Arcade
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
      )}

      {/* Sélecteur Mother Arcade Center */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {view === 'ARCADE_CENTER' && <ArcadeCenter onLaunch={launchSystem} />}

        {(view === 'MAIN_MENU' || view === 'ENCYCLOPEDIA') && (
          <div className="max-w-6xl mx-auto px-6 py-6 space-y-5 w-full">
            {/* Barre de lancement compacte + télémétrie joueur */}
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

            {/* Bibliothèque complète : Commandes & Raccourcis */}
            <EncyclopediaView
              compactHeader
              commands={allCommands}
              masteryMap={masteryMap}
              shortcutMastery={shortcutMastery}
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
            nextCount={settings.nextCount}
            onNextCountChange={(nextCount) => updateSettings({ nextCount })}
            onExitToCenter={goCenter}
            onRecordResult={handleRecordResult}
            onSessionComplete={(sum) =>
              handleAddSessionLog({ mode: 'Arcade', ...sum })
            }
          />
        )}

        {view === 'PROFILE' && (
          <PlayerProfileView
            commands={allCommands}
            masteryMap={masteryMap}
            shortcutMastery={shortcutMastery}
            sessionLogs={sessionLogs}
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

        {(view === 'NETWORK_RESCUE' || view === 'GAMEBOY' || view === 'GBA') && (
          <PlannedSystemView
            system={
              ARCADE_SYSTEM_BY_ID.get(
                view === 'NETWORK_RESCUE'
                  ? 'network-rescue'
                  : view === 'GAMEBOY'
                  ? 'gameboy'
                  : 'gba'
              )!
            }
            onBack={goCenter}
          />
        )}
      </main>

      {showGameChrome && (
        <footer className="border-t-2 border-[#2A3257] bg-[#0F1122] py-3 px-6 text-xs text-slate-400">
          <div className="max-w-6xl mx-auto flex flex-row items-center justify-between gap-2 whitespace-nowrap overflow-hidden">
            <span className="font-medium text-slate-300 truncate">
              <span className="font-display text-[#FBBF24]">Mother NOSTROMO</span>
              {' · '}Arcade Center
            </span>
            <span className="truncate">
              {allCommands.length} commandes · {ALL_SHORTCUTS.length} raccourcis · 100 % hors ligne
            </span>
          </div>
        </footer>
      )}

      <MusicBar
        musicEnabled={settings.musicEnabled}
        musicVolume={settings.musicVolume}
        onUpdateMusicSettings={updateSettings}
      />
    </div>
  );
}
