import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  FolderOpen,
  Gauge,
  Keyboard,
  Music,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameSettings, KeyboardLayoutType } from './types';
import { musicPlayer, type MusicPlayerSnapshot } from '../audio/musicPlayer';
import { arcadeAudio } from '../audio/arcadeAudio';
import { STRUDEL_SYMPHONIES } from '../audio/strudelSymphonies';
import { playPattern } from '../audio/strudelEngine';

/** Props du panneau de configuration global du jeu. */
interface SettingsMenuViewProps {
  /** Réglages actifs persistés en localStorage. */
  settings: GameSettings;
  /** Applique une mise à jour partielle des réglages. */
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  /** Réinitialise l'ensemble des statistiques de progression. */
  onResetStats: () => void;
  /** Retourne au menu principal / bibliothèque. */
  onBackToMenu: () => void;
}

const SPEED_PRESETS = [
  { label: 'Zen', value: 0.6 },
  { label: 'Normal', value: 1.0 },
  { label: 'Rapide', value: 1.5 },
  { label: 'Turbo', value: 2.2 },
];

/**
 * Vue des réglages : vitesse Arcade, disposition AZERTY/QWERTY,
 * bruitages, simulation de la touche Super, lecteur MP3 et crédits Azoth Création.
 */
export const SettingsMenuView: React.FC<SettingsMenuViewProps> = ({
  settings,
  onUpdateSettings,
  onResetStats,
  onBackToMenu,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [musicSnap, setMusicSnap] = useState<MusicPlayerSnapshot>(() =>
    musicPlayer.getSnapshot()
  );
  const [musicNotice, setMusicNotice] = useState<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return musicPlayer.subscribe(setMusicSnap);
  }, []);

  const setLayout = (keyboardLayout: KeyboardLayoutType) => {
    onUpdateSettings({ keyboardLayout });
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-6">
      <div className="pixel-box rounded-sm p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#2A3257] pb-4">
          <div className="flex items-center gap-3">
            <Sliders className="w-5 h-5 text-[#FBBF24]" />
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-[#FBBF24]">
                Réglages du jeu
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Paramètres sauvegardés automatiquement pour toutes vos sessions.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToMenu}
            className="px-4 py-2 rounded-xs bg-[#232A4A] hover:bg-[#353E6B] border-2 border-[#353E6B] text-xs font-bold text-slate-100 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu Principal</span>
          </button>
        </div>

        {/* Arcade Speed */}
        <div className="p-4 rounded-xs bg-[#0F1122] border-2 border-[#2A3257] space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Gauge className="w-4 h-4 text-[#38BDF8]" />
              <div>
                <div className="text-sm font-bold text-slate-100">
                  Vitesse du jeu Arcade
                </div>
                <div className="text-xs text-slate-400">
                  Contrôle la vitesse de chute des paquets et l’intervalle des vagues.
                </div>
              </div>
            </div>
            <span className="font-mono text-lg font-bold tabular-nums text-[#4ADE80]">
              {settings.arcadeSpeed.toFixed(1)}x
            </span>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <span className="text-xs font-mono text-slate-400">0.3x</span>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.1}
              value={settings.arcadeSpeed}
              onChange={(e) =>
                onUpdateSettings({ arcadeSpeed: Number(e.target.value) })
              }
              aria-label="Vitesse du jeu Arcade"
              className="flex-1 accent-[#FBBF24] cursor-pointer"
            />
            <span className="text-xs font-mono text-slate-400">2.5x</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {SPEED_PRESETS.map((preset) => {
              const active = Math.abs(settings.arcadeSpeed - preset.value) < 0.05;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onUpdateSettings({ arcadeSpeed: preset.value })}
                  className={`px-3 py-1.5 rounded-xs text-xs font-bold border-2 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#FBBF24] border-[#FEF3C7] text-[#060710]'
                      : 'bg-[#181B30] border-[#353E6B] text-slate-300 hover:text-white'
                  }`}
                >
                  {preset.label} ({preset.value.toFixed(1)}x)
                </button>
              );
            })}
          </div>
        </div>

        {/* Keyboard Layout (AZERTY default) */}
        <div className="p-4 rounded-xs bg-[#0F1122] border-2 border-[#2A3257] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <Keyboard className="w-4 h-4 text-[#FBBF24] mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-bold text-slate-100">
                Disposition du clavier
              </div>
              <div className="text-xs text-slate-400">
                Réglé sur AZERTY FR d’office pour les indices de symboles Linux (|, [, {'{'}, \).
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-[#090A14] border-2 border-[#2A3257] rounded-xs shrink-0">
            <button
              type="button"
              onClick={() => setLayout('AZERTY')}
              className={`px-3.5 py-1.5 rounded-xs text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                settings.keyboardLayout === 'AZERTY'
                  ? 'bg-[#4ADE80] text-[#060710]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              AZERTY FR
            </button>
            <button
              type="button"
              onClick={() => setLayout('QWERTY')}
              className={`px-3.5 py-1.5 rounded-xs text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                settings.keyboardLayout === 'QWERTY'
                  ? 'bg-[#38BDF8] text-[#060710]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              QWERTY US
            </button>
          </div>
        </div>

        {/* Audio & Super-with-Alt */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onUpdateSettings({ soundMuted: !settings.soundMuted })}
            className="p-4 rounded-xs bg-[#0F1122] border-2 border-[#2A3257] hover:border-[#38BDF8] flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              {settings.soundMuted ? (
                <VolumeX className="w-4 h-4 text-[#FB7185]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#4ADE80]" />
              )}
              <div>
                <div className="text-sm font-bold text-slate-100">
                  Effets sonores 16-Bit
                </div>
                <div className="text-xs text-slate-400">
                  Bruitages clavier &amp; validation
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-xs text-xs font-mono font-bold ${
                settings.soundMuted
                  ? 'bg-[#F43F5E]/20 text-[#FECDD3]'
                  : 'bg-[#4ADE80]/20 text-[#86EFAC]'
              }`}
            >
              {settings.soundMuted ? 'OFF' : 'ON'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                simulateSuperWithAlt: !settings.simulateSuperWithAlt,
              })
            }
            className="p-4 rounded-xs bg-[#0F1122] border-2 border-[#2A3257] hover:border-[#38BDF8] flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div>
              <div className="text-sm font-bold text-slate-100">
                Simuler Super avec Alt
              </div>
              <div className="text-xs text-slate-400">
                Évite d’ouvrir le menu OS en entraînement
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-xs text-xs font-mono font-bold ${
                settings.simulateSuperWithAlt
                  ? 'bg-[#4ADE80]/20 text-[#86EFAC]'
                  : 'bg-[#232A4A] text-slate-300'
              }`}
            >
              {settings.simulateSuperWithAlt ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* ARCADE-02 LOT 3 — Audio dynamique (moteur Strudel) : volumes indépendants, mute, STOP */}
        <div className="p-4 rounded-xs bg-[#0F1122] border-2 border-[#2A3257] space-y-3">
          <strong>Audio Arcade (Strudel)</strong>
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-400">Volume musique</label>
            <input type="range" min={0} max={1} step={0.05} defaultValue={arcadeAudio.getMusicVolume()}
              onChange={(e) => arcadeAudio.setMusicVolume(Number(e.target.value))} aria-label="Volume musique" />
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-400">Volume effets</label>
            <input type="range" min={0} max={1} step={0.05} defaultValue={1}
              onChange={(e) => arcadeAudio.setSfxVolume(Number(e.target.value))} aria-label="Volume effets" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => arcadeAudio.setMuted(!arcadeAudio.muted)}>{arcadeAudio.muted ? 'Unmute' : 'Mute'}</button>
            <button onClick={() => arcadeAudio.stopAll()}>■ STOP (aucune relance auto)</button>
            <button onClick={() => { arcadeAudio.resume(); void arcadeAudio.play('menu'); }}>▶ Reprise volontaire</button>
          </div>
          <p className="text-xs text-slate-500">Statut : {JSON.stringify(arcadeAudio.status())}</p>
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-400">Symphonie (Strudel)</label>
            <select
              aria-label="Symphonie"
              defaultValue=""
              onChange={(e) => { const s = STRUDEL_SYMPHONIES.find((x) => x.id === e.target.value); if (s) void playPattern(s.id, s.source); }}
              className="px-2 py-1.5 text-xs rounded-xs border-2 border-[#353E6B] bg-[#131629] text-slate-200"
            >
              <option value="">— choisir une symphonie —</option>
              {STRUDEL_SYMPHONIES.map((s) => <option key={s.id} value={s.id}>{s.file.replace('.mp3', '')} ({s.durationSec.toFixed(0)} s)</option>)}
            </select>
          </div>
        </div>

        {/* Music & /musique/ Folder */}
        <div className="p-4 rounded-xs bg-[#0F1122] border-2 border-[#2A3257] space-y-3">
          <input
            ref={folderInputRef}
            type="file"
            multiple
            accept="audio/*,.mp3,.wav,.ogg,.m4a"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                const count = musicPlayer.addLocalFiles(e.target.files);
                if (count > 0) {
                  onUpdateSettings({ musicEnabled: true });
                  setMusicNotice(`${count} MP3 chargé(s) depuis votre dossier.`);
                  setTimeout(() => setMusicNotice(null), 3000);
                }
              }
              e.target.value = '';
            }}
            className="hidden"
            {...({
              webkitdirectory: '',
              directory: '',
            } as React.InputHTMLAttributes<HTMLInputElement>)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Music className="w-4 h-4 text-[#FBBF24]" />
              <div>
                <div className="text-sm font-bold text-slate-100">
                  Musique 16-Bit &amp; Dossier musique/
                </div>
                <div className="text-xs text-slate-400">
                  {musicSnap.tracks.length} piste(s) intégrée(s) — compatible 100 % hors ligne.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!settings.musicEnabled) {
                    onUpdateSettings({ musicEnabled: true });
                  }
                  musicPlayer.togglePlay();
                }}
                className="px-3 py-1.5 rounded-xs bg-[#4ADE80] text-[#060710] font-bold text-xs pixel-btn flex items-center gap-1 cursor-pointer"
              >
                {musicSnap.isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Lire</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => musicPlayer.next(true)}
                className="px-2.5 py-1.5 rounded-xs bg-[#181B30] border border-[#353E6B] text-slate-200 hover:text-white text-xs flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Suivante</span>
              </button>
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xs bg-[#38BDF8] text-[#060710] font-bold text-xs pixel-btn flex items-center gap-1 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Dossier musique</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-300 shrink-0">Volume musique</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) =>
                onUpdateSettings({ musicVolume: Number(e.target.value) })
              }
              aria-label="Volume de la musique"
              className="flex-1 accent-[#FBBF24] cursor-pointer"
            />
            <span className="font-mono text-xs font-bold tabular-nums text-[#FBBF24] w-10 text-right">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>

          {musicNotice && (
            <div className="text-xs text-[#4ADE80] font-medium">{musicNotice}</div>
          )}
        </div>

        {/* COMMAND-HERO : calibration de la latence audio (compensation visuel/musique) */}
        <div>
          <div className="flex items-center justify-between text-xs font-bold text-[#38BDF8] mb-1.5">
            <span>Latence audio (calibration)</span>
            <span className="font-mono tabular-nums text-[#4ADE80]">{settings.audioLatencyMs} ms</span>
          </div>
          <input
            type="range"
            min={0}
            max={500}
            step={10}
            value={settings.audioLatencyMs}
            onChange={(e) => onUpdateSettings({ audioLatencyMs: Number(e.target.value) })}
            aria-label="Calibration de la latence audio en millisecondes"
            className="w-full accent-[#38BDF8] cursor-pointer"
          />
        </div>

        {/* Save Data Reset */}
        <div className="pt-2 border-t-2 border-[#2A3257] flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-400">
            Progression sauvegardée localement sur cet appareil.
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-3.5 py-2 rounded-xs bg-[#0F1122] border-2 border-[#353E6B] hover:border-[#F43F5E] text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Effacer la sauvegarde</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-[#F43F5E]/15 border-2 border-[#F43F5E] rounded-xs px-3 py-1.5">
              <span className="text-xs text-[#FECDD3]">Confirmer ?</span>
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
                Non
              </button>
            </div>
          )}
        </div>

        {/* Azoth Création Studio Credit */}
        <div className="p-3.5 rounded-xs bg-[#090A14] border-2 border-[#2A3257] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#FBBF24] font-display">
            Azoth Création
          </span>
          <span className="text-slate-300">
            TR9 Command Arena · Outil d’entraînement TSSR 16-bit autonome (hors ligne)
          </span>
        </div>
      </div>
    </div>
  );
};
