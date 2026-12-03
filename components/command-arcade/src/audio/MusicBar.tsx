import React, { useEffect, useRef, useState } from 'react';
import {
  Square,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Music,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { musicPlayer, type MusicPlayerSnapshot } from '../audio/musicPlayer';

/**
 * @file MusicBar.tsx
 * @description Jukebox flottant 16-bit (en bas à droite) pilotant les 12 symphonies
 * embarquées et l'import de dossiers MP3 locaux sous Windows.
 */

interface MusicBarProps {
  musicEnabled: boolean;
  musicVolume: number;
  onUpdateMusicSettings: (patch: {
    musicEnabled?: boolean;
    musicVolume?: number;
  }) => void;
}

/** Lecteur audio repliable affichant la liste de lecture et l'import MP3 local. */
export const MusicBar: React.FC<MusicBarProps> = ({
  musicEnabled,
  musicVolume,
  onUpdateMusicSettings,
}) => {
  const [snap, setSnap] = useState<MusicPlayerSnapshot>(() =>
    musicPlayer.getSnapshot()
  );
  const [expanded, setExpanded] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return musicPlayer.subscribe(setSnap);
  }, []);

  useEffect(() => {
    musicPlayer.setVolume(musicVolume);
  }, [musicVolume]);

  useEffect(() => {
    if (musicEnabled !== snap.enabled) {
      musicPlayer.setEnabled(musicEnabled);
    }
  }, [musicEnabled, snap.enabled]);

  const currentTrack = snap.tracks[snap.currentIndex];

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added = musicPlayer.addLocalFiles(files);
    if (added > 0) {
      onUpdateMusicSettings({ musicEnabled: true });
      setStatusMessage(`${added} fichier(s) MP3 chargé(s) !`);
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage('Aucun fichier audio (.mp3, .wav, .ogg) trouvé.');
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  return (
    // GAMMA-02 LOT 03 : lecteur compact flottant (ne participe pas à la hauteur de page,
    // donc aucun défilement pendant le combat).
    <div className="fixed bottom-0 right-0 z-50 border-t border-[#2A3257] bg-[#0F1122] px-4 py-2 flex justify-end shadow-[0_-4px_0px_#060710] max-w-full">
      <input
        ref={folderInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.ogg,.m4a"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
        {...({
          webkitdirectory: '',
          directory: '',
        } as React.InputHTMLAttributes<HTMLInputElement>)}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.ogg,.m4a"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {!expanded ? (
        <div className="pixel-box rounded-sm px-3 py-2 flex items-center gap-2.5 bg-[#131629]/95">
          <button
            type="button"
            onClick={() => {
              if (!musicEnabled) {
                onUpdateMusicSettings({ musicEnabled: true });
              }
              musicPlayer.togglePlay();
            }}
            aria-label={snap.isPlaying ? 'Mettre la musique en pause' : 'Lire la musique'}
            className={`w-7 h-7 rounded-xs border-2 border-[#060710] flex items-center justify-center cursor-pointer ${
              snap.isPlaying
                ? 'bg-[#4ADE80] text-[#060710]'
                : 'bg-[#FBBF24] text-[#060710]'
            }`}
          >
            {snap.isPlaying ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="text-left min-w-0 max-w-[175px] cursor-pointer"
          >
            <div className="text-[10px] font-bold text-[#38BDF8] flex items-center gap-1">
              <Music className="w-3 h-3 shrink-0" />
              <span>Musique ({snap.tracks.length})</span>
            </div>
            <div className="text-xs font-mono text-slate-100 truncate">
              {currentTrack ? currentTrack.title : 'Aucune piste'}
            </div>
          </button>

          <button type="button" onClick={() => musicPlayer.pause()} aria-label="STOP musique" className="p-1.5 border border-[#353E6B] rounded-xs"><Square className="w-3.5 h-3.5" /></button>
          <button
            type="button"
            onClick={() => musicPlayer.next(snap.isPlaying)}
            aria-label="Piste suivante"
            className="p-1.5 rounded-xs bg-[#0F1122] border border-[#353E6B] text-slate-200 hover:text-white cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="Ouvrir le lecteur musique"
            className="p-1.5 rounded-xs bg-[#0F1122] border border-[#353E6B] text-slate-300 hover:text-white cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="w-80 max-w-[calc(100vw-2rem)] pixel-box rounded-sm overflow-hidden bg-[#131629]">
          <div className="px-4 py-2.5 bg-[#181B30] border-b-2 border-[#353E6B] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Music className="w-4 h-4 text-[#FBBF24]" />
              <span className="font-display text-xs font-bold text-[#FBBF24]">
                Jukebox 16-Bit &amp; MP3
              </span>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Réduire le lecteur"
              className="p-1 rounded-xs bg-[#0F1122] border border-[#353E6B] text-slate-300 hover:text-white cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4 space-y-3">
            {/* Current Track + Transport */}
            <div className="p-3 rounded-xs bg-[#090A14] border-2 border-[#2A3257]">
              <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                <span className="text-[#38BDF8] font-semibold">
                  {currentTrack?.source === 'local'
                    ? 'MP3 local'
                    : currentTrack?.source === 'musique'
                    ? 'Dossier musique/'
                    : 'Synthé 16-Bit'}
                </span>
                <span className="font-mono tabular-nums text-slate-400">
                  {snap.currentIndex + 1}/{snap.tracks.length}
                </span>
              </div>
              <div className="text-xs font-mono font-bold text-slate-100 truncate mb-2.5">
                {currentTrack?.title ?? 'Aucune piste'}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => musicPlayer.prev(snap.isPlaying)}
                    aria-label="Piste précédente"
                    className="p-1.5 rounded-xs bg-[#181B30] border border-[#353E6B] text-slate-200 hover:text-white cursor-pointer"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!musicEnabled) {
                        onUpdateMusicSettings({ musicEnabled: true });
                      }
                      musicPlayer.togglePlay();
                    }}
                    className={`px-3 py-1.5 rounded-xs font-bold text-xs pixel-btn flex items-center gap-1 cursor-pointer ${
                      snap.isPlaying
                        ? 'bg-[#4ADE80] text-[#060710]'
                        : 'bg-[#FBBF24] text-[#060710]'
                    }`}
                  >
                    {snap.isPlaying ? (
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
                    onClick={() => musicPlayer.next(snap.isPlaying)}
                    aria-label="Piste suivante"
                    className="p-1.5 rounded-xs bg-[#181B30] border border-[#353E6B] text-slate-200 hover:text-white cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateMusicSettings({ musicEnabled: !musicEnabled })
                  }
                  aria-label={musicEnabled ? 'Couper la musique' : 'Activer la musique'}
                  className="p-1.5 rounded-xs bg-[#181B30] border border-[#353E6B] text-slate-200 hover:text-white cursor-pointer"
                >
                  {musicEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-[#FB7185]" />
                  )}
                </button>
              </div>
            </div>

            {/* Volume */}
            <div className="flex items-center gap-2.5 text-xs">
              <span className="text-slate-300 shrink-0">Vol</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={musicVolume}
                onChange={(e) =>
                  onUpdateMusicSettings({ musicVolume: Number(e.target.value) })
                }
                aria-label="Volume musique"
                className="flex-1 accent-[#FBBF24] cursor-pointer"
              />
              <span className="font-mono tabular-nums text-[#FBBF24] w-9 text-right">
                {Math.round(musicVolume * 100)}%
              </span>
            </div>

            {/* Playlist */}
            <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
              {snap.tracks.map((track, idx) => {
                const active = idx === snap.currentIndex;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      onUpdateMusicSettings({ musicEnabled: true });
                      musicPlayer.selectTrack(idx, true);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xs border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                      active
                        ? 'bg-[#232A4A] border-[#FBBF24] text-[#FEF3C7] font-semibold'
                        : 'bg-[#0F1122] border-[#2A3257] text-slate-300 hover:border-[#38BDF8]'
                    }`}
                  >
                    <span className="truncate font-mono">{track.title}</span>
                    <span className="text-[10px] text-[#38BDF8] shrink-0">
                      {track.source === 'local' ? 'PC' : 'MP3'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Load Local MP3 Folder or Files */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="py-1.5 px-2.5 rounded-xs bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#060710] font-bold text-[11px] pixel-btn flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Dossier musique</span>
              </button>
              <button
                type="button"
                onClick={() => filesInputRef.current?.click()}
                className="py-1.5 px-2.5 rounded-xs bg-[#232A4A] hover:bg-[#353E6B] border border-[#353E6B] text-slate-100 font-bold text-[11px] flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#4ADE80]" />
                <span>Ajouter MP3</span>
              </button>
            </div>

            {statusMessage && (
              <div className="text-[11px] text-[#4ADE80] font-medium text-center">
                {statusMessage}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
