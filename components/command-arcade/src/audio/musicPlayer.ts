/**
 * @file musicPlayer.ts
 * @description Moteur musical autonome 16-bit & MP3 de TR9 Command Arena (Azoth Création).
 * Charge automatiquement les pistes de `/musique/` (embarquées en base64 dans le build portable)
 * et autorise l'import de dossiers MP3 locaux sous Windows, avec repli synthétiseur Web Audio.
 */

/** Piste audio lisible par le jukebox du jeu. */
export interface MusicTrack {
  id: string;
  title: string;
  fileName: string;
  url?: string;
  source: 'musique' | 'local' | 'synth';
}

/** Instantané d'état émis aux composants abonnés (`MusicBar`, `SettingsMenuView`). */
export interface MusicPlayerSnapshot {
  tracks: MusicTrack[];
  currentIndex: number;
  isPlaying: boolean;
  volume: number;
  enabled: boolean;
  autoplayBlocked: boolean;
}

// ARCADE-02 LOT 5 : les MP3 originaux restent versionnés dans /musique/ (sources,
// hors build final) mais ne sont PLUS embarqués dans le bundle — la musique est
// produite par le moteur Strudel (strudelEngine.ts). Lecteur MP3 local conservé
// pour les fichiers ajoutés manuellement par le joueur.
const bundledMusiqueModules: Record<string, string> = {};

function formatTrackTitle(fileName: string): string {
  return fileName
    .replace(/\.(mp3|wav|ogg|m4a|flac|aac|opus)$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
}

const BUILTIN_MUSIQUE_TRACKS: MusicTrack[] = Object.entries(bundledMusiqueModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([filePath, url], idx) => {
    const fileName = filePath.split('/').pop() || `piste-${idx + 1}.mp3`;
    return {
      id: `musique-${idx}-${fileName}`,
      title: formatTrackTitle(fileName),
      fileName,
      url,
      source: 'musique' as const,
    };
  });

const SYNTH_FALLBACK_TRACKS: MusicTrack[] = [
  {
    id: 'synth-16bit-loop',
    title: 'TR9 Chiptune Synth (Intégré)',
    fileName: 'synth_16bit.internal',
    source: 'synth',
  },
];

/**
 * Contrôleur audio singleton gérant la lecture MP3, le chargement de dossiers locaux
 * et le déverrouillage automatique dès la première interaction clavier/souris.
 */
class MusicPlayerEngine {
  private audio: HTMLAudioElement | null = null;
  private tracks: MusicTrack[] =
    BUILTIN_MUSIQUE_TRACKS.length > 0
      ? [...BUILTIN_MUSIQUE_TRACKS]
      : [...SYNTH_FALLBACK_TRACKS];
  private currentIndex = 0;
  private isPlaying = false;
  private volume = 0.45;
  private enabled = true;
  private autoplayBlocked = false;
  private listeners = new Set<(snap: MusicPlayerSnapshot) => void>();

  // Synthétiseur 16-bit de secours si /musique/ est vide ou illisible
  private synthCtx: AudioContext | null = null;
  private synthTimer: number | null = null;
  private synthStep = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockHandler = () => {
        if (this.enabled && this.autoplayBlocked && !this.isPlaying) {
          this.autoplayBlocked = false;
          void this.play();
        }
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
    }
  }

  /** Abonne un composant aux changements d'état du lecteur et renvoie la fonction de désabonnement. */
  public subscribe(fn: (snap: MusicPlayerSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** Retourne une copie courante de l'état de lecture. */
  public getSnapshot(): MusicPlayerSnapshot {
    return {
      tracks: this.tracks,
      currentIndex: this.currentIndex,
      isPlaying: this.isPlaying,
      volume: this.volume,
      enabled: this.enabled,
      autoplayBlocked: this.autoplayBlocked,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'auto';
      this.audio.volume = this.volume;
      this.audio.addEventListener('ended', () => {
        this.next(true);
      });
      this.audio.addEventListener('error', () => {
        if (this.tracks.length > 1) {
          this.next(true);
        } else {
          this.stopAllAudio();
          this.startSynthFallback();
        }
      });
    }
    return this.audio;
  }

  private stopSynthFallback() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private startSynthFallback() {
    this.stopSynthFallback();
    if (typeof window === 'undefined' || !this.enabled) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.synthCtx) {
      this.synthCtx = new AudioCtx();
    }
    if (this.synthCtx.state === 'suspended') {
      this.synthCtx.resume().catch(() => {});
    }

    const notes = [220, 261.63, 329.63, 392, 329.63, 293.66, 261.63, 246.94];
    this.isPlaying = true;
    this.emit();

    this.synthTimer = window.setInterval(() => {
      if (!this.synthCtx || !this.enabled || !this.isPlaying) return;
      const now = this.synthCtx.currentTime;
      const osc = this.synthCtx.createOscillator();
      const gain = this.synthCtx.createGain();
      osc.type = 'triangle';
      const freq = notes[this.synthStep % notes.length];
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(this.volume * 0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.synthCtx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
      this.synthStep += 1;
    }, 240);
  }

  private stopAllAudio() {
    this.stopSynthFallback();
    if (this.audio) {
      this.audio.pause();
    }
  }

  public async play() {
    if (!this.enabled) return;
    const track = this.tracks[this.currentIndex];
    if (!track) return;

    if (track.source === 'synth' || !track.url) {
      this.startSynthFallback();
      return;
    }

    this.stopSynthFallback();
    const audio = this.ensureAudioElement();
    if (!audio) return;

    if (audio.src !== track.url && !audio.src.endsWith(track.url)) {
      audio.src = track.url;
    }
    audio.volume = this.volume;

    try {
      await audio.play();
      this.isPlaying = true;
      this.autoplayBlocked = false;
      this.emit();
    } catch {
      this.isPlaying = false;
      this.autoplayBlocked = true;
      this.emit();
    }
  }

  public pause() {
    this.stopAllAudio();
    this.isPlaying = false;
    this.autoplayBlocked = false;
    this.emit();
  }

  public togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      if (!this.enabled) {
        this.enabled = true;
      }
      void this.play();
    }
  }

  public selectTrack(index: number, autoplay = true) {
    if (index < 0 || index >= this.tracks.length) return;
    this.currentIndex = index;
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
      const track = this.tracks[index];
      if (track.url) {
        this.audio.src = track.url;
      }
    }
    this.emit();
    if (autoplay && this.enabled) {
      void this.play();
    }
  }

  public next(autoplay = true) {
    if (this.tracks.length === 0) return;
    const nextIndex = (this.currentIndex + 1) % this.tracks.length;
    this.selectTrack(nextIndex, autoplay);
  }

  public prev(autoplay = true) {
    if (this.tracks.length === 0) return;
    const prevIndex =
      (this.currentIndex - 1 + this.tracks.length) % this.tracks.length;
    this.selectTrack(prevIndex, autoplay);
  }

  public setVolume(vol: number) {
    this.volume = Math.min(1, Math.max(0, vol));
    if (this.audio) {
      this.audio.volume = this.volume;
    }
    this.emit();
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.pause();
    } else {
      void this.play();
    }
    this.emit();
  }

  public addLocalFiles(files: FileList | File[]) {
    const audioFiles = Array.from(files).filter(
      (file) =>
        /\.(mp3|wav|ogg|m4a|flac|aac|opus)$/i.test(file.name) ||
        file.type.startsWith('audio/')
    );

    if (audioFiles.length === 0) return 0;

    audioFiles.sort((a, b) => a.name.localeCompare(b.name));

    const newTracks: MusicTrack[] = audioFiles.map((file, idx) => ({
      id: `local-${Date.now()}-${idx}-${file.name}`,
      title: formatTrackTitle(file.name),
      fileName: file.name,
      url: URL.createObjectURL(file),
      source: 'local',
    }));

    const existingOther = this.tracks.filter(
      (t) =>
        t.source !== 'local' ||
        !newTracks.some((nt) => nt.fileName === t.fileName)
    );

    this.tracks = [...newTracks, ...existingOther];
    this.enabled = true;
    this.selectTrack(0, true);
    return newTracks.length;
  }
}

export const musicPlayer = new MusicPlayerEngine();
