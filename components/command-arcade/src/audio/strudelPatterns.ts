// ARCADE-01 LOT 4 — Sources Strudel versionnées de la salle d'arcade.
// Compositions ORIGINALES (Azoth Création) remplissant chacune une fonction ludique,
// réutilisables telles quelles dans Sonic Studio (components/super-ia/integrations/sonic-repl).
// Aucune œuvre tierce transcrite. Aucun eval de code utilisateur : ce fichier exporte
// des chaînes statiques uniquement.
//
// Métadonnées par événement : tempo (bpm), tonalité, rôle.

export type ArcadeEvent =
  | 'menu' | 'game-start' | 'correct-answer' | 'wrong-answer' | 'combo'
  | 'danger' | 'boss' | 'victory' | 'game-over' | 'pause';

export interface StrudelPattern {
  event: ArcadeEvent;
  title: string;
  bpm: number;
  key: string;
  role: string;
  source: string;
}

export const STRUDEL_PATTERNS: Record<ArcadeEvent, StrudelPattern> = {
  menu: {
    event: 'menu', title: 'Menu Néon', bpm: 100, key: 'la mineur', role: 'Thème d\'attente du menu',
    source: `// Menu Néon — 100 bpm, la mineur, arpège rétro
note("la2 la2 e3 la3 a3 e3 c4 a3").s("square").gain(0.25).room(0.4)
  .slow(2)
  .play("$")` ,
  },
  'game-start': {
    event: 'game-start', title: 'Insert Coin', bpm: 120, key: 'do majeur', role: 'Début de partie',
    source: `// Insert Coin — 120 bpm, do majeur, montée 16-bit
note("c4 e4 g4 c5").s("square").fast(2).gain(0.3)
  .play("$")` ,
  },
  'correct-answer': {
    event: 'correct-answer', title: 'Ping Validation', bpm: 140, key: 'sol majeur', role: 'Bonne réponse',
    source: `// Ping Validation — 140 bpm, sol majeur
note("g5 b5 d6").s("triangle").gain(0.5).decay(0.15).play("$")` ,
  },
  'wrong-answer': {
    event: 'wrong-answer', title: 'Buzzer', bpm: 90, key: 'mi bémol mineur', role: 'Mauvaise réponse',
    source: `// Buzzer — 90 bpm, dissonance descendante
note("eb4 d4 c4 bb3").s("sawtooth").gain(0.3).decay(0.2).play("$")` ,
  },
  combo: {
    event: 'combo', title: 'Combo xN', bpm: 150, key: 'la majeur', role: 'Combo (monte en intensité)',
    source: `// Combo — 150 bpm, la majeur, arpège croissant
note("a4 c#5 e5 a5 c#6 e6").s("square").fast(3).gain(0.35).play("$")` ,
  },
  danger: {
    event: 'danger', title: 'Alerte Rouge', bpm: 160, key: 'si mineur', role: 'Danger imminent',
    source: `// Alerte Rouge — 160 bpm, si mineur, pulsation anxieuse
note("b2 b2 f#3 b2").s("sawtooth").gain(0.3).lpf(800).fast(2).play("$")` ,
  },
  boss: {
    event: 'boss', title: 'Thème Boss', bpm: 130, key: 'ré mineur', role: 'Combat de boss',
    source: `// Thème Boss — 130 bpm, ré mineur, basse lourde + riff
note("d2 d2 f2 d2 g2 d2 a2 d3").s("sawtooth").gain(0.35).lpf(1200)
  .slow(1).play("$")` ,
  },
  victory: {
    event: 'victory', title: 'Symphonie Victoire', bpm: 126, key: 'do majeur', role: 'Victoire',
    source: `// Victoire — 126 bpm, do majeur, thème héroïque
note("c4 e4 g4 c5 e5 g5").s("square").gain(0.3).room(0.5)
  .play("$")` ,
  },
  'game-over': {
    event: 'game-over', title: 'Game Over', bpm: 70, key: 'la mineur', role: 'Fin de partie',
    source: `// Game Over — 70 bpm, descente mineure
note("a3 e3 c3 a2").s("triangle").gain(0.4).decay(0.4).slow(2).play("$")` ,
  },
  pause: {
    event: 'pause', title: 'Pause', bpm: 60, key: 'do majeur', role: 'Écran de pause',
    source: `// Pause — 60 bpm, nappe suspendue
note("c3 g3").s("sine").gain(0.25).decay(0.8).sustain(1).play("$")` ,
  },
};

/** Exporte toutes les sources pour Sonic Studio (import statique, aucun eval). */
export function strudelSourcesForSonicStudio(): { event: ArcadeEvent; source: string }[] {
  return (Object.keys(STRUDEL_PATTERNS) as ArcadeEvent[]).map((k) => ({ event: k, source: STRUDEL_PATTERNS[k].source }));
}
