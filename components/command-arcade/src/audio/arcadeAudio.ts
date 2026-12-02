// ARCADE-02 — Adaptateur audio Arcade (moteur Strudel RÉEL pour la musique,
// soundFx WebAudio pour les effets). Règles : démarrage uniquement après une
// interaction utilisateur ; un seul pattern Strudel actif à la fois (transition
// = stop du précédent) ; volumes musique et effets indépendants ; mute ; STOP
// immédiat sans aucune relance automatique ; aucun eval de code utilisateur.
import { soundFx } from './soundFx';
import { STRUDEL_PATTERNS, type ArcadeEvent } from './strudelPatterns';
import { initStrudelEngine, playPattern, stopMusic, resumeMusic, setMusicVolume, getMusicVolume, audioStatus } from './strudelEngine';

// Événements joués en boucle Strudel (thèmes) ; les autres = jingles via soundFx.
const MUSIC_EVENTS: Partial<Record<ArcadeEvent, ArcadeEvent>> = {
  menu: 'menu',
  'game-start': 'game-start',
  boss: 'boss',
  danger: 'danger',
  victory: 'victory',
  'game-over': 'game-over',
  pause: 'pause',
};
const SFX_EVENTS: Partial<Record<ArcadeEvent, () => void>> = {
  'correct-answer': () => soundFx.playCommandSuccess(),
  'wrong-answer': () => soundFx.playKeyError(),
  combo: () => soundFx.playLockOn(),
};

class ArcadeAudioEngine {
  private unlocked = false;
  private stopped = false;

  /** À appeler UNIQUEMENT sur une interaction utilisateur (pointerdown/keydown). */
  async unlock(): Promise<void> {
    if (this.unlocked) return;
    this.unlocked = true;
    soundFx.unlock();
    try { await initStrudelEngine(); } catch { /* audio indisponible : on ignore */ }
  }

  /** Joue l'événement : boucle/jingle Strudel ou effet soundFx selon le mapping. */
  async play(event: ArcadeEvent): Promise<void> {
    if (!this.unlocked || this.stopped) return;
    const music = MUSIC_EVENTS[event];
    if (music && STRUDEL_PATTERNS[music]) {
      await playPattern(music, STRUDEL_PATTERNS[music].source);
    } else if (!music && SFX_EVENTS[event] && !soundFx.muted) {
      try { SFX_EVENTS[event]!(); } catch { /* audio indisponible */ }
    }
  }

  setMusicVolume(v: number): void { setMusicVolume(v); }
  getMusicVolume(): number { return getMusicVolume(); }
  setSfxVolume(v: number): void { soundFx.setVolume(v); }
  setMuted(m: boolean): void { soundFx.setMuted(m); if (m) stopMusic(); }
  get muted(): boolean { return soundFx.muted; }

  /** Arrêt immédiat musique + effets. Aucune relance automatique ensuite. */
  stopAll(): void {
    this.stopped = true;
    stopMusic();
    soundFx.stopAll();
  }

  /** Reprise volontaire, UNIQUEMENT sur action utilisateur. */
  resume(): void {
    this.stopped = false;
    resumeMusic();
    soundFx.unlock();
  }

  status() { return audioStatus(); }
}

export const arcadeAudio = new ArcadeAudioEngine();
