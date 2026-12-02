// ARCADE-01 LOT 4 — Adaptateur audio Arcade.
// Enveloppe le moteur chiptune local (soundFx, WebAudio, aucun CDN, aucun sample externe)
// et expose les événements nominalisés de la salle d'arcade.
// Règles : démarrage uniquement après une interaction utilisateur (unlock),
// arrêt immédiat possible, AUCUNE relance automatique après STOP,
// aucun eval de code utilisateur (les patterns Strudel restent des données statiques).
import { soundFx } from './soundFx';
import type { ArcadeEvent } from './strudelPatterns';

const EVENT_TO_FX: Record<ArcadeEvent, () => void> = {
  menu: () => soundFx.playKeyClick(),
  'game-start': () => soundFx.playLevelUp(),
  'correct-answer': () => soundFx.playCommandSuccess(),
  'wrong-answer': () => soundFx.playKeyError(),
  combo: () => soundFx.playLockOn(),
  danger: () => soundFx.playDamage(),
  boss: () => soundFx.playExplosion(),
  victory: () => soundFx.playLevelUp(),
  'game-over': () => soundFx.playExplosion(),
  pause: () => soundFx.playKeyClick(),
};

class ArcadeAudioEngine {
  private unlocked = false;
  private stopped = false;

  /** À appeler sur la première interaction utilisateur (pointerdown/keydown). */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    soundFx.unlock?.();
  }

  play(event: ArcadeEvent): void {
    if (!this.unlocked || this.stopped || soundFx.muted) return;
    try { EVENT_TO_FX[event](); } catch { /* audio indisponible : on ignore */ }
  }

  setVolume(v: number): void { soundFx.setVolume(Math.min(1, Math.max(0, v))); }
  setMuted(m: boolean): void { soundFx.setMuted(m); }
  get muted(): boolean { return soundFx.muted; }

  /** Arrêt immédiat. Aucun redémarrage automatique ensuite : play() devient inerte. */
  stopAll(): void {
    this.stopped = true;
    soundFx.stopAll?.();
  }

  /** Réactive après un STOP explicite (appelé uniquement sur une action utilisateur). */
  resume(): void {
    this.stopped = false;
    this.unlock();
  }
}

export const arcadeAudio = new ArcadeAudioEngine();
