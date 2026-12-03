// ARCADE-02 LOT 1 — Moteur audio Strudel RÉEL pour Arcade.
// Réutilise exactement les interfaces et versions de Sonic Studio
// (components/super-ia/integrations/sonic-repl) : core.evalScope + core.repl
// + @strudel/webaudio. Aucun eval de code utilisateur : seules les chaînes
// statiques versionnées de strudelPatterns.ts / strudelSymphonies.ts sont évaluées.
// Un seul pattern actif à la fois (stop avant play) : pas de lectures simultanées
// incontrôlées. Volume musique indépendant des effets (soundFx a son propre master).
import * as core from '@strudel/core';
import * as mini from '@strudel/mini';
import * as tonal from '@strudel/tonal';
import * as audio from '@strudel/webaudio';
import { transpiler } from '@strudel/transpiler';

type ReplEngine = { evaluate: (code: string) => Promise<unknown>; stop: () => void };

let engine: ReplEngine | null = null;
let ready = false;
let musicVolume = 0.8;
let activeName: string | null = null;
let stopped = false;
let lastError = '';

/** Initialise le moteur (idempotent). À appeler après une interaction utilisateur. */
export async function initStrudelEngine(): Promise<void> {
  if (ready || engine) return;
  await core.evalScope(core, mini, tonal, audio);
  for (const [name, value] of Object.entries(core.controls || {})) {
    if (typeof value === 'function') (globalThis as Record<string, unknown>)[name] = value;
  }
  engine = core.repl({
    // Volume musique appliqué par hap : chaque événement passe par ce master.
    defaultOutput: (hap: unknown, deadline: number, hapDuration: number) => {
      const h = hap as { value?: Record<string, unknown> };
      const v = (h.value ??= {});
      v.gain = typeof v.gain === 'number' ? v.gain * musicVolume : musicVolume;
      return audio.webaudioOutput(hap, deadline, hapDuration);
    },
    getTime: () => audio.getAudioContext().currentTime,
    transpiler,
    onEvalError: (e: Error) => { lastError = e.message; },
    onUpdateState: (s: { error?: Error }) => { if (s.error) lastError = s.error.message; },
  }) as ReplEngine;
  if (typeof engine.evaluate !== 'function' || typeof engine.stop !== 'function') {
    throw new Error('API du moteur Strudel incompatible');
  }
  await audio.registerSynthSounds();
  ready = true;
}

/**
 * Joue un pattern versionné (chaîne statique de confiance).
 * Arrête toujours le pattern précédent : un seul pattern actif à la fois.
 */
export async function playPattern(name: string, source: string): Promise<void> {
  if (!ready || !engine || stopped) return;
  engine.stop();
  activeName = name;
  lastError = '';
  await engine.evaluate(source);
}

/** STOP musique : arrêt immédiat, aucune relance automatique ensuite. */
export function stopMusic(): void {
  stopped = true;
  activeName = null;
  try { engine?.stop(); } catch { /* ignore */ }
}

/** Reprise UNIQUEMENT sur action utilisateur explicite. */
export function resumeMusic(): void {
  stopped = false;
}

export function setMusicVolume(v: number): void {
  musicVolume = Math.min(1, Math.max(0, v));
}

export function getMusicVolume(): number { return musicVolume; }

export interface ArcadeAudioStatus {
  ready: boolean;
  active: string | null;
  stopped: boolean;
  musicVolume: number;
  audioContext: string;
  lastError: string;
}

export function audioStatus(): ArcadeAudioStatus {
  return {
    ready,
    active: activeName,
    stopped,
    musicVolume,
    audioContext: audio.getAudioContext()?.state ?? 'none',
    lastError,
  };
}

// Handle de recette (LOT 4) : permet à Chromium de vérifier la production audio réelle.
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__arcadeAudio = { audioStatus, playPattern, stopMusic, resumeMusic, setMusicVolume, initStrudelEngine };
}
