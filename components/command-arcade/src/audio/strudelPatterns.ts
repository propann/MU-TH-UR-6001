// ARCADE-02 — Sources Strudel versionnées de la salle d'arcade (patterns corrigés
// et validés pour le moteur réel, LOT 1). Compositions ORIGINALES Azoth Création.
// Réutilisables telles quelles dans Sonic Studio. Aucun eval de code utilisateur :
// ce fichier n'exporte que des chaînes statiques évaluées par strudelEngine.
//
// Convention : `loop: true` = boucle de thème (menu, boss…) ; `loop: false` = jingle
// one-shot joué en `.firstCycle()`.

export type ArcadeEvent =
  | 'menu' | 'game-start' | 'correct-answer' | 'wrong-answer' | 'combo'
  | 'danger' | 'boss' | 'victory' | 'game-over' | 'pause';

export interface StrudelPattern {
  event: ArcadeEvent;
  title: string;
  bpm: number;
  key: string;
  role: string;
  loop: boolean;
  source: string;
}

export const STRUDEL_PATTERNS: Record<ArcadeEvent, StrudelPattern> = {
  menu: {
    event: 'menu', title: 'Menu Néon', bpm: 100, key: 'la mineur', role: 'Boucle d\'attente du menu', loop: true,
    source: `setcpm(100/4)
stack(
  note("la2 e3 a3 c4 e4 a3").s("square").gain(0.22).room(0.4),
  s("bd ~ ~ ~").gain(0.18)
)`,
  },
  'game-start': {
    event: 'game-start', title: 'Insert Coin', bpm: 120, key: 'do majeur', role: 'Jingle de début de partie', loop: false,
    source: `setcpm(120/4)
note("c4 e4 g4 c5 g4 e4").s("square").gain(0.3).firstCycle()`,
  },
  'correct-answer': {
    event: 'correct-answer', title: 'Ping Validation', bpm: 140, key: 'sol majeur', role: 'Jingle bonne réponse', loop: false,
    source: `setcpm(140/4)
note("g5 b5 d6").s("triangle").gain(0.5).decay(0.15).firstCycle()`,
  },
  'wrong-answer': {
    event: 'wrong-answer', title: 'Buzzer', bpm: 90, key: 'mi bémol mineur', role: 'Jingle mauvaise réponse', loop: false,
    source: `setcpm(90/4)
note("eb4 d4 c4 bb3").s("sawtooth").gain(0.28).decay(0.2).firstCycle()`,
  },
  combo: {
    event: 'combo', title: 'Combo xN', bpm: 150, key: 'la majeur', role: 'Jingle combo (arpège croissant)', loop: false,
    source: `setcpm(150/4)
note("a4 c#5 e5 a5 c#6 e6").s("square").gain(0.32).firstCycle()`,
  },
  danger: {
    event: 'danger', title: 'Alerte Rouge', bpm: 160, key: 'si mineur', role: 'Boucle de danger', loop: true,
    source: `setcpm(160/4)
stack(
  note("b2 f#3 b2 f#3").s("sawtooth").gain(0.26).lpf(800),
  s("hh*8").gain(0.12)
)`,
  },
  boss: {
    event: 'boss', title: 'Thème Boss', bpm: 130, key: 'ré mineur', role: 'Boucle de combat de boss', loop: true,
    source: `setcpm(130/4)
stack(
  note("d2 d2 f2 d2 g2 d2 a2 d3").s("sawtooth").gain(0.3).lpf(1200),
  s("bd ~ bd ~").gain(0.22)
)`,
  },
  victory: {
    event: 'victory', title: 'Symphonie Victoire', bpm: 126, key: 'do majeur', role: 'Thème de victoire', loop: true,
    source: `setcpm(126/4)
stack(
  note("c4 e4 g4 c5 e5 g5").s("square").gain(0.28).room(0.5),
  s("bd ~ ~ ~").gain(0.18)
)`,
  },
  'game-over': {
    event: 'game-over', title: 'Game Over', bpm: 70, key: 'la mineur', role: 'Jingle de fin de partie', loop: false,
    source: `setcpm(70/4)
note("a3 e3 c3 a2").s("triangle").gain(0.4).decay(0.4).firstCycle()`,
  },
  pause: {
    event: 'pause', title: 'Pause', bpm: 60, key: 'do majeur', role: 'Nappe de pause', loop: true,
    source: `setcpm(60/4)
note("c3 g3").s("sine").gain(0.25).sustain(1)`,
  },
};

/** Exporte toutes les sources pour Sonic Studio (import statique, aucun eval). */
export function strudelSourcesForSonicStudio(): { event: ArcadeEvent; source: string }[] {
  return (Object.keys(STRUDEL_PATTERNS) as ArcadeEvent[]).map((k) => ({ event: k, source: STRUDEL_PATTERNS[k].source }));
}
