// ARCADE-02 LOT 2 — Transcriptions Strudel des 12 Symphonies Numériques 16-Bit.
// Provenance : compositions ORIGINALES Azoth Création (voir musique/LIRE_MOI.txt et
// DOCUMENTATION.md de l'archive TR9) — droits détenus, transcription autorisée.
// Chaque entrée transcrit progressivement rythme, basse, mélodie et harmonie.
// BPM/tonalité : valeurs estimées (les MP3 originaux restent la source de référence).
// Fichiers originaux préservés dans musique/ (hors build final, voir LOT 5).

export interface SymphonyPattern {
  id: string;
  file: string;
  title: string;
  durationSec: number;
  bpm: number;
  key: string;
  structure: string;
  instruments: string;
  role: string;
  source: string;
}

export const STRUDEL_SYMPHONIES: SymphonyPattern[] = [
  {
    id: 'symphonie-01', file: '01_Symphonie_Terminal_Chill.mp3', title: 'Terminal Chill',
    durationSec: 53.4, bpm: 90, key: 'la mineur', structure: 'intro nappe → thème calme → outro',
    instruments: 'nappe sine, arpège square, kick discret', role: 'Thème calme de démarrage',
    source: `
stack(
  note("la2 c3 e3 a3").s("sine").gain(0.22).slow(2),
  note("a3 c4 e4 a4").s("square").gain(0.12).slow(2),
  s("bd ~ ~ ~").gain(0.15)
)`,
  },
  {
    id: 'symphonie-02', file: '02_Arcade_Laser_16Bit.mp3', title: 'Arcade Laser 16-Bit',
    durationSec: 43.0, bpm: 128, key: 'mi mineur', structure: 'riff laser en boucle',
    instruments: 'square lead, basse saw, hats 16-bit', role: 'Ambiance arcade générique',
    source: `
stack(
  note("e4 g4 b4 e5").s("square").gain(0.2).fast(2),
  note("e2 e2").s("sawtooth").gain(0.25).slow(2),
  s("hh*8").gain(0.12)
)`,
  },
  {
    id: 'symphonie-03', file: '03_Kernel_Overdrive_16Bit.mp3', title: 'Kernel Overdrive',
    durationSec: 40.0, bpm: 150, key: 'sol mineur', structure: 'montée progressive, break, reprise',
    instruments: 'saw lead, basse 8-bit, kick soutenu', role: 'Niveau rapide / overdrive',
    source: `
stack(
  note("g4 a#4 d5 g5").s("sawtooth").gain(0.22).fast(2),
  note("g2").s("square").gain(0.3).fast(4),
  s("bd*4").gain(0.2)
)`,
  },
  {
    id: 'symphonie-04', file: '04_Symphonie_Omarchy_Neon.mp3', title: 'Omarchy Neon',
    durationSec: 48.0, bpm: 110, key: 'ré majeur', structure: 'synthwave, nappe large',
    instruments: 'pad, arpège néon, basse ronde', role: 'Ambiance synthwave Hyprland',
    source: `
stack(
  note("d3 f#3 a3 d4").s("sawtooth").gain(0.18).room(0.6).slow(2),
  note("d5 f#5 a5").s("square").gain(0.12).fast(2),
  note("d2").s("sine").gain(0.3).slow(4)
)`,
  },
  {
    id: 'symphonie-05', file: '05_Symphonie_Firewall_Boss.mp3', title: 'Firewall Boss',
    durationSec: 37.9, bpm: 130, key: 'ré mineur', structure: 'thème épique de boss',
    instruments: 'cuivres synth, basse lourde, caisse claire', role: 'Combat de boss (défense réseau)',
    source: `
stack(
  note("d2 d2 f2 d2 g2 d2 a2 d3").s("sawtooth").gain(0.3).lpf(1200),
  s("bd ~ sd ~").gain(0.24)
)`,
  },
  {
    id: 'symphonie-06', file: '06_Symphonie_Nuit_Sysadmin.mp3', title: 'Nuit Sysadmin',
    durationSec: 61.3, bpm: 80, key: 'fa mineur', structure: 'nocturne, concentration',
    instruments: 'piano doux, nappes, sub bass', role: 'Ambiance nocturne & concentration',
    source: `
stack(
  note("f2 a2 c3 f3").s("triangle").gain(0.22).slow(2),
  note("f4 c5").s("sine").gain(0.1).slow(4),
  s("~ ~ ~ ~").gain(0.05)
)`,
  },
  {
    id: 'symphonie-07', file: '07_Symphonie_Cyber_DHCP.mp3', title: 'Cyber DHCP',
    durationSec: 48.8, bpm: 140, key: 'do mineur', structure: 'électronique dynamique',
    instruments: 'arpège rapide, basse pulsée, percussions',
    role: 'Rythmique électronique dynamique',
    source: `
stack(
  note("c4 eb4 g4 c5").s("square").gain(0.16).fast(2),
  note("c2").s("sawtooth").gain(0.28).fast(4),
  s("hh*8").gain(0.14)
)`,
  },
  {
    id: 'symphonie-08', file: '08_Symphonie_Privilege_Root.mp3', title: 'Privilège Root',
    durationSec: 42.4, bpm: 120, key: 'sol majeur', structure: 'montée en puissance',
    instruments: 'lead montant, power chords, kick', role: 'Montée en puissance symphonique',
    source: `
stack(
  note("g3 b3 d4 g4 b4 d5").s("sawtooth").gain(0.22),
  note("g2 g2").s("square").gain(0.26).slow(2),
  s("bd ~ ~ bd").gain(0.2)
)`,
  },
  {
    id: 'symphonie-09', file: '09_Symphonie_Tunnel_SSH.mp3', title: 'Tunnel SSH',
    durationSec: 55.4, bpm: 100, key: 'la mineur', structure: 'arpèges profonds, nappes stéréo',
    instruments: 'arpège profond, nappe stéréo', role: 'Ambiance tunnel sécurisé',
    source: `
stack(
  note("a2 e3 a3 c4 e4").s("triangle").gain(0.2).slow(2),
  note("a1").s("sine").gain(0.3).slow(4),
  s("~ ~ hh ~").gain(0.08)
)`,
  },
  {
    id: 'symphonie-10', file: '10_Symphonie_Victoire_TSSR.mp3', title: 'Victoire TSSR',
    durationSec: 45.0, bpm: 126, key: 'do majeur', structure: 'thème héroïque majeur',
    instruments: 'lead carré, chords, grosse caisse', role: 'Thème de victoire',
    source: `
stack(
  note("c4 e4 g4 c5 e5 g5").s("square").gain(0.26).room(0.5),
  note("c3 e3 g3").s("sawtooth").gain(0.2).slow(2),
  s("bd ~ ~ ~").gain(0.2)
)`,
  },
  {
    id: 'symphonie-11', file: '11_Symphonie_Matrice_Linux.mp3', title: 'Matrice Linux',
    durationSec: 45.7, bpm: 160, key: 'mi mineur', structure: 'séquences rapides 16-bit',
    instruments: 'arpège 16-bit ultra rapide, basse', role: 'Niveau rapide matrice',
    source: `
stack(
  note("e4 g4 b4 e5 g5 b5").s("square").gain(0.14).fast(4),
  note("e2").s("sawtooth").gain(0.28).fast(4),
  s("hh*16").gain(0.1)
)`,
  },
  {
    id: 'symphonie-12', file: '12_Symphonie_Finale_Hyperespace.mp3', title: 'Finale Hyperespace',
    durationSec: 54.9, bpm: 135, key: 'do majeur', structure: 'grand final multi-mouvements',
    instruments: 'orchestration synth complète', role: 'Grand final',
    source: `
stack(
  note("c4 e4 g4 c5").s("square").gain(0.2).room(0.5),
  note("c3 g3 e4").s("sawtooth").gain(0.2).slow(2),
  s("bd ~ ~ bd").gain(0.22)
)`,
  },
];
