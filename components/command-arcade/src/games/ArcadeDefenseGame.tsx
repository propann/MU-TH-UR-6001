import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  Maximize,
  Minimize,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Sliders,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  CommandCategory,
  CommandEntry,
  DifficultyLevel,
  ShortcutSystem,
} from '../engine/types';
import { STRUDEL_PATTERNS } from '../audio/strudelPatterns';

/** COMMAND-HERO : facteur de tempo — la chute et le spawn sont calés sur le BPM
 *  de la boucle de jeu (Thème Boss, 130 BPM) : plus la musique est rapide, plus ça tombe vite. */
const GAMEPLAY_BPM = STRUDEL_PATTERNS.boss.bpm;
const TEMPO_FACTOR = GAMEPLAY_BPM / 120;
import { ALL_SHORTCUTS } from '../catalog/index';
import { soundFx } from '../audio/soundFx';
import { NextQueue, NEXT_COUNT_DEFAULT } from '../engine/nextQueue';
import { NextQueuePanel } from './NextQueuePanel';
import { SHORTCUT_SYSTEMS, SHORTCUT_SYSTEM_BY_ID, entryThemeOf, entryLabelOf } from './arcadeEntryMeta';
import { getShortcutSystemTheme } from '../themes/systemThemes';
import {
  CATEGORY_ORDER,
  LEARNING_PATHS,
  LEVEL_NAMES,
  sameSelection,
  filterByCategories,
  initialSelection,
  loadStored,
  orderedCategories,
  saveStored,
} from '../engine/deckSelection';
import { CheckChip, DeckPicker } from './DeckPicker';

const STORAGE_ARCADE_CATEGORIES = 'tr9.arcade.categories.v2';
const STORAGE_ARCADE_SHORTCUTS = 'tr9.arcade.shortcutSystems';
const STORAGE_ARCADE_MAX_LEVEL = 'tr9.arcade.maxLevel';

// GAMMA-02 : helpers d'affichage partagés avec le panneau NEXT (arcadeEntryMeta).
const entryTheme = entryThemeOf;
const entryLabel = entryLabelOf;
import retroArenaShieldImg from '../assets/images/retro_arena_shield_1794739944020.jpg';

/**
 * @file ArcadeDefenseGame.tsx
 * @description Jeu Arcade spatial 16-bit sur 10 niveaux progressifs — Azoth Création.
 * Le joueur pilote le vaisseau TR9 en bas de l'arène : chaque caractère exact
 * tire un laser vert qui repousse la cible, et la frappe complète détruit le paquet.
 */

type ArcadeState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';
type ArcadeMode = 'typing' | 'comprehension';

const MAX_LEVEL = 10;

interface LevelSpec {
  level: number;
  title: string;
  targetKills: number;
  baseSpeed: number;
  spawnInterval: number;
  maxOnScreen: number;
  minLen: number;
  maxLen: number;
}

const LEVEL_SPECS: LevelSpec[] = [
  { level: 1, title: 'Recrue Terminal', targetKills: 4, baseSpeed: 1.5, spawnInterval: 4.5, maxOnScreen: 2, minLen: 1, maxLen: 13 },
  { level: 2, title: 'Opérateur Junior', targetKills: 4, baseSpeed: 1.75, spawnInterval: 4.2, maxOnScreen: 2, minLen: 5, maxLen: 17 },
  { level: 3, title: 'Technicien Poste', targetKills: 4, baseSpeed: 2.0, spawnInterval: 4.0, maxOnScreen: 3, minLen: 8, maxLen: 21 },
  { level: 4, title: 'Admin Réseau L2', targetKills: 4, baseSpeed: 2.25, spawnInterval: 3.8, maxOnScreen: 3, minLen: 11, maxLen: 25 },
  { level: 5, title: 'Admin Linux', targetKills: 4, baseSpeed: 2.5, spawnInterval: 3.5, maxOnScreen: 3, minLen: 14, maxLen: 29 },
  { level: 6, title: 'Défense Pare-feu', targetKills: 5, baseSpeed: 2.8, spawnInterval: 3.3, maxOnScreen: 3, minLen: 17, maxLen: 34 },
  { level: 7, title: 'Spécialiste CLI', targetKills: 5, baseSpeed: 3.05, spawnInterval: 3.1, maxOnScreen: 4, minLen: 20, maxLen: 40 },
  { level: 8, title: 'Ingénieur Systèmes', targetKills: 5, baseSpeed: 3.3, spawnInterval: 2.9, maxOnScreen: 4, minLen: 23, maxLen: 48 },
  { level: 9, title: 'Architecte Multi-OS', targetKills: 5, baseSpeed: 3.6, spawnInterval: 2.7, maxOnScreen: 4, minLen: 26, maxLen: 60 },
  { level: 10, title: 'Boss Terminal TSSR', targetKills: 6, baseSpeed: 3.9, spawnInterval: 2.5, maxOnScreen: 4, minLen: 30, maxLen: 120 },
];

interface EnemyPacket {
  uid: string;
  entry: CommandEntry;
  lane: number;
  yPercent: number;
  speed: number;
  hintRevealed: number;
  hitFlashUntil: number;
}

interface LaserProjectile {
  id: string;
  lane: number;
  startY: number;
  targetY: number;
  progress: number;
  colorHex: string;
  isFinish?: boolean;
}

interface SparkParticle {
  dx: number;
  dy: number;
  color: string;
  size: number;
}

interface ExplosionEffect {
  id: string;
  lane: number;
  yPercent: number;
  colorHex: string;
  isBreach?: boolean;
  sparks: SparkParticle[];
}

interface ImpactSpark {
  id: string;
  lane: number;
  yPercent: number;
  colorHex: string;
}

interface ScorePopup {
  id: string;
  lane: number;
  yPercent: number;
  text: string;
  subtext?: string;
  colorHex: string;
}

const STARFIELD_SLOW = Array.from({ length: 24 }, (_, idx) => ({
  id: `s-${idx}`,
  left: ((idx * 37 + 11) % 96) + 2,
  top: (idx * 29 + 7) % 100,
  size: idx % 4 === 0 ? 2 : 1,
  color: idx % 5 === 0 ? '#38BDF8' : idx % 7 === 0 ? '#C084FC' : '#94A3B8',
}));

const STARFIELD_FAST = Array.from({ length: 14 }, (_, idx) => ({
  id: `f-${idx}`,
  left: ((idx * 53 + 19) % 94) + 3,
  top: (idx * 41 + 13) % 100,
  color: idx % 3 === 0 ? '#FBBF24' : '#E0F2FE',
}));

function buildRadialSparks(primaryHex: string, count = 12): SparkParticle[] {
  const palette = [primaryHex, '#FBBF24', '#FDE68A', '#E0F2FE'];
  return Array.from({ length: count }, (_, idx) => {
    const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.35;
    const dist = 24 + Math.random() * 36;
    return {
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist),
      color: palette[idx % palette.length],
      size: idx % 3 === 0 ? 6 : 4,
    };
  });
}

/** Props du mode Arcade 10 Niveaux. */
interface ArcadeDefenseGameProps {
  commands: CommandEntry[];
  speedMultiplier: number;
  onSpeedChange: (speed: number) => void;
  audioLatencyMs: number;
  soundMuted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  /** GAMMA-02 LOT 04 : nombre de commandes visibles dans la file NEXT (0..5). */
  nextCount: number;
  onNextCountChange: (n: number) => void;
  /** GAMMA-02 LOT 01/03 : retour au Mother Arcade Center (arrêt propre du jeu). */
  onExitToCenter: () => void;
  onRecordResult: (
    commandId: string,
    success: boolean,
    wpm: number,
    charErrors: Record<string, number>
  ) => void;
  onSessionComplete?: (summary: {
    label: string;
    wpm: number;
    accuracy: number;
    itemsCompleted: number;
  }) => void;
}

const PixelSpaceship: React.FC<{ firing: boolean }> = ({ firing }) => (
  <svg
    viewBox="0 0 32 32"
    className="w-12 h-12 drop-shadow-[0_4px_0_#060710]"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {/* Cannon flash when firing */}
    {firing && (
      <>
        <rect x="14" y="0" width="4" height="4" fill="#FDE68A" />
        <rect x="15" y="4" width="2" height="2" fill="#4ADE80" />
      </>
    )}
    {/* Nose cannon */}
    <rect x="15" y="4" width="2" height="4" fill="#FBBF24" />
    {/* Upper fuselage */}
    <rect x="14" y="8" width="4" height="4" fill="#E0F2FE" />
    <rect x="13" y="12" width="6" height="4" fill="#38BDF8" />
    {/* Cockpit glass */}
    <rect x="14" y="12" width="4" height="4" fill="#FBBF24" />
    {/* Mid body & side cannons */}
    <rect x="10" y="16" width="12" height="4" fill="#38BDF8" />
    <rect x="6" y="18" width="4" height="4" fill="#94A3B8" />
    <rect x="22" y="18" width="4" height="4" fill="#94A3B8" />
    <rect x="6" y="16" width="2" height="2" fill="#F43F5E" />
    <rect x="24" y="16" width="2" height="2" fill="#F43F5E" />
    {/* Wings */}
    <rect x="4" y="20" width="24" height="4" fill="#1D4ED8" />
    <rect x="2" y="22" width="4" height="4" fill="#38BDF8" />
    <rect x="26" y="22" width="4" height="4" fill="#38BDF8" />
    {/* Rear hull */}
    <rect x="10" y="24" width="12" height="2" fill="#E0F2FE" />
    {/* Twin thrusters */}
    <rect x="11" y="26" width="3" height="3" fill="#FBBF24" />
    <rect x="18" y="26" width="3" height="3" fill="#FBBF24" />
    <rect x="12" y="29" width="1" height="2" fill="#F43F5E" />
    <rect x="19" y="29" width="1" height="2" fill="#F43F5E" />
  </svg>
);

/**
 * Arène de défense spatiale à 3 couloirs avec difficulté progressive sur 10 niveaux.
 */
export const ArcadeDefenseGame: React.FC<ArcadeDefenseGameProps> = ({
  commands,
  speedMultiplier,
  onSpeedChange,
  audioLatencyMs,
  soundMuted,
  onToggleMute,
  onOpenSettings,
  nextCount,
  onNextCountChange,
  onExitToCenter,
  onRecordResult,
  onSessionComplete,
}) => {
  const [gameState, setGameState] = useState<ArcadeState>('TITLE_MENU');
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void containerRef.current?.requestFullscreen();
  };
  const [selectedCats, setSelectedCats] = useState<Set<CommandCategory>>(
    () => initialSelection(loadStored<unknown>(STORAGE_ARCADE_CATEGORIES, null), CATEGORY_ORDER)
  );
  const [selectedSystems, setSelectedSystems] = useState<Set<ShortcutSystem>>(() => {
    const stored = loadStored<unknown>(STORAGE_ARCADE_SHORTCUTS, []);
    return new Set(
      Array.isArray(stored)
        ? stored.filter((s): s is ShortcutSystem => SHORTCUT_SYSTEMS.includes(s as ShortcutSystem))
        : []
    );
  });
  const [maxDifficulty, setMaxDifficulty] = useState<DifficultyLevel>(() =>
    loadStored<DifficultyLevel>(STORAGE_ARCADE_MAX_LEVEL, 3)
  );
  const [arcadeMode, setArcadeMode] = useState<ArcadeMode>('typing');

  const [hp, setHp] = useState(100);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [levelKills, setLevelKills] = useState(0);
  const [levelUpBanner, setLevelUpBanner] = useState<string | null>(null);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [clearedCount, setClearedCount] = useState(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [errorKeystrokes, setErrorKeystrokes] = useState(0);
  const [sessionStartMs, setSessionStartMs] = useState<number>(Date.now());

  const [packets, setPackets] = useState<EnemyPacket[]>([]);
  const [lockedUid, setLockedUid] = useState<string | null>(null);
  const [typedBuffer, setTypedBuffer] = useState('');
  const [hasErrorFlash, setHasErrorFlash] = useState(false);

  // Ship & weapon visual states
  const [shipLane, setShipLane] = useState<number>(1);
  const [shipFiring, setShipFiring] = useState(false);
  const [projectiles, setProjectiles] = useState<LaserProjectile[]>([]);
  const [explosions, setExplosions] = useState<ExplosionEffect[]>([]);
  const [impactSparks, setImpactSparks] = useState<ImpactSpark[]>([]);
  const [scorePopups, setScorePopups] = useState<ScorePopup[]>([]);
  const [warpActive, setWarpActive] = useState(false);
  const [lastNeutralized, setLastNeutralized] = useState<CommandEntry | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const packetsRef = useRef<EnemyPacket[]>([]);
  const lockedUidRef = useRef<string | null>(null);
  const typedRef = useRef('');
  const levelRef = useRef(1);
  const speedRef = useRef(speedMultiplier);
  const spawnTimerRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const sessionLoggedRef = useRef(false);
  const usedIdsRef = useRef<Set<string>>(new Set());
  const recentIdsRef = useRef<string[]>([]);
  const lastCategoryRef = useRef<string | null>(null);

  // GAMMA-02 LOT 04 : file NEXT unique, consommée par le spawn réel.
  const nextQueueRef = useRef<NextQueue<CommandEntry> | null>(null);
  const [nextPreview, setNextPreview] = useState<CommandEntry[]>([]);
  const nextCountRef = useRef(nextCount);
  nextCountRef.current = nextCount;
  const pickRef = useRef<(lvl: number) => CommandEntry>(() => {
    throw new Error('pick non initialisé');
  });

  const refreshNextPreview = useCallback(() => {
    setNextPreview(nextQueueRef.current ? nextQueueRef.current.peek() : []);
  }, []);

  packetsRef.current = packets;
  lockedUidRef.current = lockedUid;
  typedRef.current = typedBuffer;
  levelRef.current = level;
  speedRef.current = speedMultiplier;

  const shortcutCommands = useMemo<CommandEntry[]>(() => {
    return ALL_SHORTCUTS.map((sc) => ({
      id: sc.id,
      command: sc.arcadeAlias,
      category: 'Omarchy & Hyprland',
      difficulty: sc.difficulty,
      summary: `${sc.system} : ${sc.action}`,
      tssrContext: `${sc.keys.join(' + ')} — ${sc.explanation}`,
      source: 'builtin',
      tokens: sc.keys.map((k) => ({
        token: k,
        role: 'Touche',
        explanation: sc.explanation,
      })),
    }));
  }, []);

  const categories = useMemo(() => orderedCategories(commands), [commands]);

  const counts = useMemo(() => {
    const r: Partial<Record<CommandCategory, number>> = {};
    commands.forEach((c) => {
      r[c.category] = (r[c.category] || 0) + 1;
    });
    return r;
  }, [commands]);

  const shortcutCounts = useMemo(() => {
    const r: Partial<Record<ShortcutSystem, number>> = {};
    ALL_SHORTCUTS.forEach((s) => {
      r[s.system] = (r[s.system] || 0) + 1;
    });
    return r;
  }, []);

  useEffect(() => saveStored(STORAGE_ARCADE_CATEGORIES, Array.from(selectedCats)), [selectedCats]);
  useEffect(
    () => saveStored(STORAGE_ARCADE_SHORTCUTS, Array.from(selectedSystems)),
    [selectedSystems]
  );
  useEffect(() => saveStored(STORAGE_ARCADE_MAX_LEVEL, maxDifficulty), [maxDifficulty]);

  // Deck = commandes des domaines cochés + raccourcis des systèmes cochés
  const activePool = useMemo(() => {
    const pool = [
      ...filterByCategories(commands, selectedCats),
      ...shortcutCommands.filter((s) => {
        const sys = SHORTCUT_SYSTEM_BY_ID.get(s.id);
        return !!sys && selectedSystems.has(sys);
      }),
    ];
    const byLevel = pool.filter((c) => c.difficulty <= maxDifficulty);
    return byLevel.length > 0 ? byLevel : pool;
  }, [commands, shortcutCommands, selectedCats, selectedSystems, maxDifficulty]);

  const deckLabel = useMemo(() => {
    const parts: string[] = [];
    const path = LEARNING_PATHS.find((p) => sameSelection(selectedCats, p.categories));
    if (selectedCats.size === categories.length) parts.push('Toutes les commandes');
    else if (path) parts.push(`Parcours ${path.label}`);
    else if (selectedCats.size > 3) parts.push(`${selectedCats.size} thèmes de commandes`);
    else parts.push(...Array.from(selectedCats));
    if (selectedSystems.size === SHORTCUT_SYSTEMS.length) parts.push('Tous les raccourcis');
    else parts.push(...Array.from(selectedSystems).map((s) => `Raccourcis ${s}`));
    return parts.length > 0 ? parts.join(' + ') : 'Aucun deck coché';
  }, [selectedCats, selectedSystems, categories.length]);

  const mixesCategories = useMemo(
    () => new Set(activePool.map((c) => c.category)).size > 1,
    [activePool]
  );

  // Smart anti-repeat, category-rotating & collision-avoiding random command picker
  const pickCommandForLevel = useCallback(
    (lvl: number): CommandEntry => {
      const spec = LEVEL_SPECS[Math.min(MAX_LEVEL - 1, Math.max(0, lvl - 1))];
      const sortedByLen = [...activePool].sort(
        (a, b) => a.command.length - b.command.length
      );

      let levelWindow = sortedByLen.filter(
        (c) => c.command.length >= spec.minLen && c.command.length <= spec.maxLen
      );

      // Ensure rich variety in small/narrow windows by falling back to a progressive slice
      if (levelWindow.length < 10 && sortedByLen.length > 0) {
        const progress = (lvl - 1) / (MAX_LEVEL - 1);
        const windowSize = Math.max(10, Math.ceil(sortedByLen.length * 0.45));
        const maxStart = Math.max(0, sortedByLen.length - windowSize);
        const startIdx = Math.round(progress * maxStart);
        levelWindow = sortedByLen.slice(startIdx, startIdx + windowSize);
      }

      if (levelWindow.length === 0) levelWindow = sortedByLen;

      const onScreenIds = new Set(packetsRef.current.map((p) => p.entry.id));
      const onScreenFirstChars = new Set(
        packetsRef.current.map((p) => p.entry.command[0])
      );
      const recentSet = new Set(recentIdsRef.current);

      const notOnScreen = levelWindow.filter((c) => !onScreenIds.has(c.id));
      const basePool = notOnScreen.length > 0 ? notOnScreen : levelWindow;

      // Reset cycle bag when every eligible command in this level window has been spawned
      const unusedInWindow = basePool.filter((c) => !usedIdsRef.current.has(c.id));
      if (unusedInWindow.length === 0) {
        for (const c of levelWindow) {
          usedIdsRef.current.delete(c.id);
        }
      }

      const freshPool = basePool.filter((c) => !usedIdsRef.current.has(c.id));
      const withoutRecent = freshPool.filter((c) => !recentSet.has(c.id));
      const preferredFresh = withoutRecent.length > 0 ? withoutRecent : freshPool;

      const noFirstCharCollision = preferredFresh.filter(
        (c) => !onScreenFirstChars.has(c.command[0])
      );
      const tier1 = noFirstCharCollision.length > 0 ? noFirstCharCollision : preferredFresh;

      const distinctCat =
        mixesCategories && lastCategoryRef.current
          ? tier1.filter((c) => c.category !== lastCategoryRef.current)
          : tier1;

      const finalCandidates =
        distinctCat.length > 0
          ? distinctCat
          : tier1.length > 0
          ? tier1
          : basePool;

      const chosen =
        finalCandidates[Math.floor(Math.random() * finalCandidates.length)];

      usedIdsRef.current.add(chosen.id);
      lastCategoryRef.current = chosen.category;
      recentIdsRef.current = [...recentIdsRef.current.slice(-17), chosen.id];

      return chosen;
    },
    [activePool, mixesCategories]
  );
  pickRef.current = pickCommandForLevel;

  // GAMMA-02 LOT 04 : réinitialisation de la file NEXT au changement de deck
  // (catégories / systèmes / difficulté) et au changement de taille d'aperçu.
  useEffect(() => {
    nextQueueRef.current?.reset();
    refreshNextPreview();
  }, [activePool, refreshNextPreview]);

  useEffect(() => {
    const q = nextQueueRef.current;
    if (q) {
      q.setVisibleSize(nextCount);
      refreshNextPreview();
    }
  }, [nextCount, refreshNextPreview]);

  // GAMMA-02 LOT 04 : réinitialisation au changement de niveau (hors startGame).
  useEffect(() => {
    if (nextQueueRef.current && gameState === 'PLAYING') {
      nextQueueRef.current.reset();
      refreshNextPreview();
    }
  }, [level, gameState, refreshNextPreview]);

  // GAMMA-02 LOT 01 : arrêt propre des effets à la fermeture du jeu.
  useEffect(() => () => { soundFx.stopAll(); }, []);

  const spawnPacket = useCallback(
    (currentLevel: number) => {
      if (activePool.length === 0) return;
      const spec =
        LEVEL_SPECS[Math.min(MAX_LEVEL - 1, Math.max(0, currentLevel - 1))];
      // GAMMA-02 LOT 04 : la tête de file est exactement le prochain spawn.
      const entry =
        nextQueueRef.current?.consume() ?? pickCommandForLevel(currentLevel);
      refreshNextPreview();

      const laneCounts = [0, 1, 2].map(
        (l) => packetsRef.current.filter((p) => p.lane === l && p.yPercent < 42).length
      );
      const minCount = Math.min(...laneCounts);
      const candidateLanes = [0, 1, 2].filter((l) => laneCounts[l] === minCount);
      const lane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];

      // Longer commands get extra breathing room so the fall stays comfortable
      const lengthFactor = Math.max(0.5, 16 / Math.max(12, entry.command.length));

      const pkt: EnemyPacket = {
        uid: `pkt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        entry,
        lane,
        yPercent: 2,
        speed: spec.baseSpeed * lengthFactor,
        hintRevealed: 0,
        hitFlashUntil: 0,
      };

      setPackets((prev) => [...prev, pkt]);
    },
    [activePool.length, pickCommandForLevel, refreshNextPreview]
  );

  const startGame = () => {
    sessionLoggedRef.current = false;
    usedIdsRef.current.clear();
    recentIdsRef.current = [];
    lastCategoryRef.current = null;
    // GAMMA-02 LOT 04 : file NEXT neuve, remplie dans l'ordre de spawn prévu.
    nextQueueRef.current = new NextQueue<CommandEntry>(
      () => pickRef.current(levelRef.current),
      nextCountRef.current ?? NEXT_COUNT_DEFAULT
    );
    refreshNextPreview();
    setHp(100);
    setScore(0);
    setLevel(1);
    setLevelKills(0);
    setLevelUpBanner(null);
    setCombo(0);
    setBestCombo(0);
    setClearedCount(0);
    setTotalKeystrokes(0);
    setErrorKeystrokes(0);
    setSessionStartMs(Date.now());
    setPackets([]);
    setProjectiles([]);
    setExplosions([]);
    setImpactSparks([]);
    setScorePopups([]);
    setWarpActive(false);
    setLockedUid(null);
    setTypedBuffer('');
    setShipLane(1);
    setLastNeutralized(null);
    spawnTimerRef.current = 0;
    lastFrameRef.current = null;
    setGameState('PLAYING');
    setTimeout(() => {
      spawnPacket(1);
      inputRef.current?.focus();
    }, 60);
  };

  const adjustSpeed = (delta: number) => {
    const next = Math.round((speedMultiplier + delta) * 10) / 10;
    onSpeedChange(Math.min(2.5, Math.max(0.3, next)));
  };

  useEffect(() => {
    if (
      (gameState === 'GAME_OVER' || gameState === 'VICTORY') &&
      !sessionLoggedRef.current &&
      clearedCount > 0
    ) {
      sessionLoggedRef.current = true;
      const mins = Math.max(0.05, (Date.now() - sessionStartMs) / 60000);
      const finalWpm = Math.round((totalKeystrokes - errorKeystrokes) / 5 / mins);
      const finalAcc =
        totalKeystrokes > 0
          ? Math.max(
              0,
              Math.round(((totalKeystrokes - errorKeystrokes) / totalKeystrokes) * 100)
            )
          : 100;
      onSessionComplete?.({
        label: `${deckLabel} · Niv ${level}/10 (${speedMultiplier.toFixed(1)}x)`,
        wpm: finalWpm,
        accuracy: finalAcc,
        itemsCompleted: clearedCount,
      });
    }
  }, [
    gameState,
    clearedCount,
    totalKeystrokes,
    errorKeystrokes,
    sessionStartMs,
    deckLabel,
    level,
    speedMultiplier,
    onSessionComplete,
  ]);

  // Main animation loop for falling packets + flying laser shots
  useEffect(() => {
    if (gameState !== 'PLAYING') {
      lastFrameRef.current = null;
      return;
    }

    let animId = 0;

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const mult = speedRef.current * TEMPO_FACTOR;
      const spec =
        LEVEL_SPECS[Math.min(MAX_LEVEL - 1, Math.max(0, levelRef.current - 1))];

      let breached = 0;
      const breachLanes: number[] = [];
      const updated: EnemyPacket[] = [];
      for (const pkt of packetsRef.current) {
        const nextY = pkt.yPercent + pkt.speed * mult * dt;
        if (nextY >= 78) {
          breached += 1;
          breachLanes.push(pkt.lane);
          if (lockedUidRef.current === pkt.uid) {
            setLockedUid(null);
            setTypedBuffer('');
          }
        } else {
          updated.push({ ...pkt, yPercent: nextY });
        }
      }

      if (breached > 0) {
        soundFx.playDamage();
        setHasErrorFlash(true);
        setTimeout(() => setHasErrorFlash(false), 200);
        for (const bl of breachLanes) {
          const bId = `breach-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          setExplosions((prev) => [
            ...prev,
            {
              id: bId,
              lane: bl,
              yPercent: 78,
              colorHex: '#FB7185',
              isBreach: true,
              sparks: buildRadialSparks('#FB7185', 10),
            },
          ]);
          setTimeout(() => {
            setExplosions((prev) => prev.filter((ex) => ex.id !== bId));
          }, 480);
        }
        setCombo(0);
        setHp((prev) => {
          const nextHp = Math.max(0, prev - breached * 15);
          if (nextHp === 0) {
            setGameState('GAME_OVER');
          }
          return nextHp;
        });
      }

      setPackets(updated);

      // Update laser projectiles traveling up to enemy packets
      setProjectiles((prev) =>
        prev
          .map((shot) => ({
            ...shot,
            progress: shot.progress + dt * (shot.isFinish ? 7.5 : 11),
          }))
          .filter((shot) => shot.progress < 1)
      );

      const effectiveInterval = spec.spawnInterval / mult; // mult inclut TEMPO_FACTOR
      spawnTimerRef.current += dt;
      if (
        spawnTimerRef.current >= effectiveInterval &&
        updated.length < spec.maxOnScreen
      ) {
        spawnTimerRef.current = 0;
        spawnPacket(levelRef.current);
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [gameState, spawnPacket]);

  const fireShipLaser = (
    lane: number,
    targetY: number,
    colorHex: string,
    isFinish = false
  ) => {
    setShipLane(lane);
    setShipFiring(true);
    setTimeout(() => setShipFiring(false), 95);

    const shot: LaserProjectile = {
      id: `shot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lane,
      startY: 82,
      targetY: Math.max(6, targetY + 6),
      progress: 0,
      colorHex,
      isFinish,
    };
    setProjectiles((prev) => [...prev, shot]);

    const sparkId = `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setImpactSparks((prev) => [
      ...prev,
      { id: sparkId, lane, yPercent: Math.max(4, targetY + 5), colorHex },
    ]);
    setTimeout(() => {
      setImpactSparks((prev) => prev.filter((sp) => sp.id !== sparkId));
    }, 180);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (gameState === 'PLAYING') setGameState('PAUSED');
      else if (gameState === 'PAUSED') {
        setGameState('PLAYING');
        setTimeout(() => inputRef.current?.focus(), 40);
      }
      return;
    }

    if (gameState !== 'PLAYING') return;

    if (e.key === 'Tab') {
      e.preventDefault();
      if (packets.length === 0) return;

      if (arcadeMode === 'comprehension' && lockedUid) {
        setPackets((prev) =>
          prev.map((p) =>
            p.uid === lockedUid
              ? {
                  ...p,
                  hintRevealed: Math.min(p.entry.command.length, p.hintRevealed + 3),
                }
              : p
          )
        );
        return;
      }

      const currentIdx = packets.findIndex((p) => p.uid === lockedUid);
      const nextPkt = packets[(currentIdx + 1) % packets.length];
      setLockedUid(nextPkt.uid);
      setShipLane(nextPkt.lane);
      setTypedBuffer('');
      return;
    }

    if (e.key === 'Backspace') {
      if (typedBuffer.length > 0) {
        const next = typedBuffer.slice(0, -1);
        setTypedBuffer(next);
        if (next.length === 0) setLockedUid(null);
      }
      return;
    }

    if (e.key.length !== 1) return;
    e.preventDefault();

    setTotalKeystrokes((k) => k + 1);

    let targetPkt = packets.find((p) => p.uid === lockedUid) ?? null;

    if (!targetPkt) {
      const sorted = [...packets].sort((a, b) => b.yPercent - a.yPercent);
      targetPkt = sorted.find((p) => p.entry.command[0] === e.key) ?? null;
      if (!targetPkt) {
        soundFx.playKeyError();
        setErrorKeystrokes((er) => er + 1);
        setCombo(0);
        setHasErrorFlash(true);
        setTimeout(() => setHasErrorFlash(false), 160);
        return;
      }
      setLockedUid(targetPkt.uid);
      setShipLane(targetPkt.lane);
      soundFx.playLockOn();
    }

    const expected = targetPkt.entry.command[typedBuffer.length];
    const targetColorHex = entryTheme(targetPkt.entry).hex;

    if (e.key === expected) {
      soundFx.playKeyClick();
      const nextTyped = typedBuffer + e.key;
      setTypedBuffer(nextTyped);

      // Fire colored laser from spaceship up into this packet and apply gentle knockback!
      const isComplete = nextTyped === targetPkt.entry.command;
      fireShipLaser(targetPkt.lane, targetPkt.yPercent, targetColorHex, isComplete);

      const hitUid = targetPkt.uid;
      const hitLane = targetPkt.lane;
      const hitY = targetPkt.yPercent;

      if (!isComplete) {
        setPackets((prev) =>
          prev.map((p) =>
            p.uid === hitUid
              ? {
                  ...p,
                  yPercent: Math.max(2, p.yPercent - 1.4),
                  hitFlashUntil: Date.now() + 130,
                }
              : p
          )
        );
      } else {
        // Command destroyed! Rich 16-bit explosion + sparks + shockwave + floating score
        soundFx.playExplosion();
        soundFx.playCommandSuccess();
        const nextCombo = combo + 1;
        const mult = Math.min(8, 1 + Math.floor(nextCombo / 3));
        const points = targetPkt.entry.command.length * 10 * mult;

        setScore((s) => s + points);
        setCombo(nextCombo);
        setBestCombo((b) => Math.max(b, nextCombo));
        setClearedCount((c) => c + 1);
        setLastNeutralized(targetPkt.entry);

        const elapsedMin = Math.max(0.01, (Date.now() - sessionStartMs) / 60000);
        const approxWpm = Math.round((totalKeystrokes + 1) / 5 / elapsedMin);
        onRecordResult(targetPkt.entry.id, true, approxWpm, {});

        // Multi-particle pixel explosion + floating score popup
        const expId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        setExplosions((prev) => [
          ...prev,
          {
            id: expId,
            lane: hitLane,
            yPercent: hitY,
            colorHex: targetColorHex,
            sparks: buildRadialSparks(targetColorHex, 12),
          },
        ]);
        setTimeout(() => {
          setExplosions((prev) => prev.filter((ex) => ex.id !== expId));
        }, 500);

        const popId = `pop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        setScorePopups((prev) => [
          ...prev,
          {
            id: popId,
            lane: hitLane,
            yPercent: Math.max(8, hitY),
            text: `+${points}`,
            subtext: nextCombo >= 3 ? `COMBO x${mult}` : undefined,
            colorHex: targetColorHex,
          },
        ]);
        setTimeout(() => {
          setScorePopups((prev) => prev.filter((pp) => pp.id !== popId));
        }, 840);

        // Advance level progression (1..10)
        const currentSpec =
          LEVEL_SPECS[Math.min(MAX_LEVEL - 1, Math.max(0, level - 1))];
        const nextKills = levelKills + 1;
        let nextLevelForSpawn = level;

        if (nextKills >= currentSpec.targetKills) {
          if (level >= MAX_LEVEL) {
            setLevelKills(nextKills);
            setPackets((prev) => prev.filter((p) => p.uid !== hitUid));
            setLockedUid(null);
            setTypedBuffer('');
            setGameState('VICTORY');
            return;
          } else {
            const unlockedLevel = level + 1;
            nextLevelForSpawn = unlockedLevel;
            setLevel(unlockedLevel);
            setLevelKills(0);
            setHp((prevHp) => Math.min(100, prevHp + 10));
            const nextTitle = LEVEL_SPECS[unlockedLevel - 1].title;
            setLevelUpBanner(`Niveau ${unlockedLevel} / ${MAX_LEVEL} · ${nextTitle} (+10% bouclier)`);
            soundFx.playLevelUp();
            setWarpActive(true);
            setTimeout(() => setWarpActive(false), 1400);
            setTimeout(() => setLevelUpBanner(null), 2200);
          }
        } else {
          setLevelKills(nextKills);
        }

        setPackets((prev) => {
          const remaining = prev.filter((p) => p.uid !== hitUid);
          if (remaining.length === 0) {
            setTimeout(() => spawnPacket(nextLevelForSpawn), 280);
          }
          return remaining;
        });
        setLockedUid(null);
        setTypedBuffer('');
      }
    } else {
      soundFx.playKeyError();
      setErrorKeystrokes((er) => er + 1);
      setCombo(0);
      onRecordResult(targetPkt.entry.id, false, 0, { [expected]: 1 });
      setHasErrorFlash(true);
      setTimeout(() => setHasErrorFlash(false), 160);
    }
  };

  const accuracy =
    totalKeystrokes > 0
      ? Math.max(
          0,
          Math.round(((totalKeystrokes - errorKeystrokes) / totalKeystrokes) * 100)
        )
      : 100;

  const wpm = useMemo(() => {
    const mins = Math.max(0.05, (Date.now() - sessionStartMs) / 60000);
    return Math.round((totalKeystrokes - errorKeystrokes) / 5 / mins);
  }, [totalKeystrokes, errorKeystrokes, sessionStartMs]);

  const currentSpec =
    LEVEL_SPECS[Math.min(MAX_LEVEL - 1, Math.max(0, level - 1))];

  const hpStatusLabel =
    hp > 60 ? 'NOMINAL' : hp > 30 ? 'ALERTE' : 'CRITIQUE';

  if (gameState === 'TITLE_MENU') {
    return (
      <div ref={containerRef} className="max-w-5xl mx-auto px-6 py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch pixel-box rounded-sm overflow-hidden">
          <div className="lg:col-span-5 relative min-h-[240px] bg-[#0F1122] border-b-2 lg:border-b-0 lg:border-r-2 border-[#353E6B]">
            <img
              src={retroArenaShieldImg}
              alt="Bouclier pixel art 16-bit bloquant des paquets ennemis"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>

          <div className="lg:col-span-7 p-6 flex flex-col justify-between">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-[#FBBF24] mb-1.5">
                Arcade · Vaisseau TR9 (10 Niveaux)
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed mb-4">
                Pilotez votre vaisseau en bas de l’écran : chaque lettre réussie tire un
                laser et repousse la cible. Commencez par des commandes courtes au niveau
                1 puis montez jusqu’au niveau 10.
              </p>

              <div className="mb-4">
                <label className="block text-xs font-bold text-[#38BDF8] mb-2">
                  Deck : {deckLabel} ({activePool.length} cartes)
                </label>
                <div className="p-2.5 bg-[#090A14] border-2 border-[#2A3257] rounded-xs space-y-2.5">
                  <DeckPicker
                    categories={categories}
                    selected={selectedCats}
                    counts={counts}
                    onChange={setSelectedCats}
                    onPath={(cats) => {
                      setSelectedCats(new Set(cats));
                      setSelectedSystems(new Set());
                    }}
                    onAll={(checked) => {
                      setSelectedCats(checked ? new Set(categories) : new Set());
                      setSelectedSystems(checked ? new Set(SHORTCUT_SYSTEMS) : new Set());
                    }}
                  >
                    <span className="block text-[11px] font-bold text-[#C084FC]">
                      Raccourcis clavier
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 sm:pl-[78px]">
                      {SHORTCUT_SYSTEMS.map((sys) => {
                        const theme = getShortcutSystemTheme(sys);
                        return (
                          <CheckChip
                            key={sys}
                            label={sys}
                            checked={selectedSystems.has(sys)}
                            onToggle={() =>
                              setSelectedSystems((prev) => {
                                const next = new Set(prev);
                                if (next.has(sys)) next.delete(sys);
                                else next.add(sys);
                                return next;
                              })
                            }
                            swatchClass={theme.swatchBgClass}
                            activeClass={theme.activeBgClass}
                            count={shortcutCounts[sys]}
                          />
                        );
                      })}
                    </div>
                  </DeckPicker>
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#2A3257]">
                    <span className="text-[11px] font-bold text-[#4ADE80] w-[72px] shrink-0">
                      Jusqu’au
                    </span>
                    {([1, 2, 3] as DifficultyLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setMaxDifficulty(lvl)}
                        className={`px-2.5 py-1 text-xs rounded-xs border-2 transition-colors whitespace-nowrap cursor-pointer ${
                          maxDifficulty === lvl
                            ? 'bg-[#4ADE80] border-[#DCFCE7] text-[#060710] font-bold'
                            : 'bg-[#0F1122] border-[#353E6B] text-slate-300 hover:border-[#526099]'
                        }`}
                      >
                        Niv {lvl} · {LEVEL_NAMES[lvl]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                <div>
                  <label className="block text-xs font-bold text-[#38BDF8] mb-1.5">
                    Mode
                  </label>
                  <div className="flex p-1 bg-[#090A14] border-2 border-[#2A3257] rounded-xs">
                    <button
                      type="button"
                      onClick={() => setArcadeMode('typing')}
                      className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-xs transition-colors whitespace-nowrap cursor-pointer ${
                        arcadeMode === 'typing'
                          ? 'bg-[#38BDF8] text-[#060710]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Frappe Directe
                    </button>
                    <button
                      type="button"
                      onClick={() => setArcadeMode('comprehension')}
                      className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-xs transition-colors whitespace-nowrap cursor-pointer ${
                        arcadeMode === 'comprehension'
                          ? 'bg-[#FBBF24] text-[#060710]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Défi Mission
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-[#38BDF8] mb-1.5">
                    <span>Vitesse Arcade</span>
                    <span className="font-mono tabular-nums text-[#4ADE80]">
                      {speedMultiplier.toFixed(1)}x
                    </span>
                  </div>
                  <div className="bg-[#090A14] border-2 border-[#2A3257] rounded-xs px-3 py-2 flex items-center gap-2.5">
                    <span className="text-[11px] font-mono text-slate-400">0.3x</span>
                    <input
                      type="range"
                      min={0.3}
                      max={2.5}
                      step={0.1}
                      value={speedMultiplier}
                      onChange={(e) => onSpeedChange(Number(e.target.value))}
                      aria-label="Vitesse du jeu arcade"
                      className="flex-1 accent-[#FBBF24] cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-slate-400">2.5x</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={startGame}
                disabled={activePool.length === 0}
                className="flex-1 py-3 px-6 bg-[#4ADE80] hover:bg-[#22C55E] text-[#060710] font-bold text-sm rounded-xs pixel-btn flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#4ADE80]"
              >
                <Play className="w-4 h-4" />
                <span>
                  {activePool.length === 0 ? 'Coche au moins un deck' : 'Décoller (Niveau 1)'}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="py-3 px-4 bg-[#232A4A] hover:bg-[#353E6B] text-slate-100 font-bold text-xs rounded-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sliders className="w-4 h-4 text-[#FBBF24]" />
                <span>Réglages</span>
              </button>
              <button
                type="button"
                onClick={onExitToCenter}
                className="py-3 px-4 bg-[#232A4A] hover:bg-[#353E6B] text-slate-100 font-bold text-xs rounded-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Home className="w-4 h-4 text-[#FBBF24]" />
                <span>Arcade Center</span>
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label="Plein écran"
                title="Plein écran"
                className="py-3 px-4 bg-[#232A4A] hover:bg-[#353E6B] text-slate-100 font-bold text-xs rounded-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {isFullscreen ? <Minimize className="w-4 h-4 text-[#38BDF8]" /> : <Maximize className="w-4 h-4 text-[#38BDF8]" />}
                <span>{isFullscreen ? 'Quitter' : 'Plein écran'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // GAMMA-02 LOT 03 : zone de combat maximale, aucun défilement pendant le combat.
  const lockedPkt = packets.find((p) => p.uid === lockedUid) ?? null;

  return (
    <div
      className="flex-1 min-h-0 w-full max-w-7xl mx-auto px-4 py-3 flex flex-col gap-2 overflow-hidden"
      onClick={() => {
        if (gameState === 'PLAYING') inputRef.current?.focus();
      }}
    >
      {/* HUD supérieur compact */}
      <div className="pixel-box rounded-sm px-4 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <div className="text-[11px] text-slate-400">Bouclier</div>
            <div className="flex items-center gap-2.5 mt-0.5">
              <div className="w-24 h-3 bg-[#090A14] border border-[#353E6B] overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hp > 60
                      ? 'bg-[#4ADE80]'
                      : hp > 30
                      ? 'bg-[#FBBF24]'
                      : 'bg-[#F43F5E]'
                  }`}
                  style={{ width: `${hp}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold tabular-nums text-slate-100">
                {hp}% · {hpStatusLabel}
              </span>
            </div>
          </div>

          <div className="text-xs">
            <span className="text-slate-400 block">
              Niveau ({levelKills}/{currentSpec.targetKills})
            </span>
            <span className="text-base font-mono font-bold tabular-nums text-[#4ADE80]">
              {level} / {MAX_LEVEL}
            </span>
          </div>

          <div className="text-xs">
            <span className="text-slate-400 block">Score</span>
            <span className="text-base font-mono font-bold tabular-nums text-[#38BDF8]">
              {score}
            </span>
          </div>

          <div className="text-xs">
            <span className="text-slate-400 block">Combo</span>
            <span className="text-base font-mono font-bold tabular-nums text-[#FBBF24]">
              {combo} (x{Math.min(8, 1 + Math.floor(combo / 3))})
            </span>
          </div>

          <div className="text-xs">
            <span className="text-slate-400 block">MPM / Préc.</span>
            <span className="text-base font-mono font-bold tabular-nums text-slate-100">
              {wpm} · {accuracy}%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1.5 bg-[#090A14] border-2 border-[#2A3257] rounded-xs px-2 py-1"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-[11px] text-slate-300 mr-1">Vitesse</span>
            <button
              type="button"
              onClick={() => adjustSpeed(-0.2)}
              aria-label="Ralentir"
              className="p-1 rounded-xs hover:bg-[#232A4A] text-slate-200 cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="text-xs font-mono font-bold tabular-nums text-[#FBBF24] w-9 text-center">
              {speedMultiplier.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => adjustSpeed(0.2)}
              aria-label="Accélérer"
              className="p-1 rounded-xs hover:bg-[#232A4A] text-slate-200 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={soundMuted ? 'Activer le son' : 'Couper le son'}
            className="p-2 rounded-xs bg-[#0F1122] border-2 border-[#353E6B] text-slate-200 hover:text-white cursor-pointer"
          >
            {soundMuted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setGameState((st) => (st === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
            }}
            title={gameState === 'PAUSED' ? 'Reprendre' : 'Pause'}
            className="px-3 py-1.5 rounded-xs bg-[#FBBF24] text-[#060710] font-bold text-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {gameState === 'PAUSED' ? (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Reprendre</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onExitToCenter();
            }}
            title="Retour au Mother Arcade Center (arrêt du jeu, du clavier et du son)"
            className="px-3 py-1.5 rounded-xs bg-[#232A4A] hover:bg-[#353E6B] text-slate-100 font-bold text-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Home className="w-3.5 h-3.5 text-[#FBBF24]" />
            <span>Arcade Center</span>
          </button>
        </div>
      </div>

      <input
        ref={inputRef}
        type="text"
        value=""
        onChange={() => {}}
        onKeyDown={handleKeyDown}
        autoFocus
        aria-label="Saisie des commandes Arcade"
        className="sr-only"
      />

      {/* Zone centrale maximale : arène + file NEXT à droite */}
      <div className="flex-1 flex gap-2 min-h-0">
      <div
        className={`relative flex-1 min-w-0 bg-[#090A14] border-2 rounded-sm overflow-hidden crt-scanlines shadow-[4px_4px_0px_#060710] transition-colors ${
          hasErrorFlash
            ? 'border-[#F43F5E] animate-shake shadow-[inset_0_0_40px_rgba(244,63,94,0.35)]'
            : warpActive
            ? 'border-[#4ADE80] shadow-[inset_0_0_32px_rgba(74,222,128,0.22)]'
            : 'border-[#353E6B]'
        }`}
      >
        {/* Parallax Animated Starfield + Retro Grid */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute inset-0 animate-star-slow">
            {STARFIELD_SLOW.map((star) => (
              <span
                key={star.id}
                style={{
                  left: `${star.left}%`,
                  top: `${star.top}%`,
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  backgroundColor: star.color,
                }}
                className="absolute opacity-60"
              />
            ))}
          </div>
          <div className="absolute inset-0 animate-star-fast">
            {STARFIELD_FAST.map((star) => (
              <span
                key={star.id}
                style={{
                  left: `${star.left}%`,
                  top: `${star.top}%`,
                  width: warpActive ? '2px' : '1px',
                  height: warpActive ? '14px' : '3px',
                  backgroundColor: star.color,
                }}
                className="absolute opacity-75"
              />
            ))}
          </div>
        </div>
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.16) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* 3 Space Lanes */}
        <div className="absolute inset-0 grid grid-cols-3 pointer-events-none">
          <div className="border-r border-[#232A4A]/70" />
          <div className="border-r border-[#232A4A]/70" />
          <div />
        </div>

        {/* Non-blocking Level-Up Banner */}
        {levelUpBanner && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-25 px-4 py-1.5 rounded-xs bg-[#22C55E] border-2 border-[#DCFCE7] text-[#060710] font-display text-xs font-bold shadow-[3px_3px_0px_#060710] whitespace-nowrap pointer-events-none">
            {levelUpBanner}
          </div>
        )}

        {/* Color-Matched Laser Projectiles Fired per Hit Letter */}
        {projectiles.map((shot) => {
          const currentY =
            shot.startY - (shot.startY - shot.targetY) * shot.progress;
          return (
            <div
              key={shot.id}
              style={{
                top: `${currentY}%`,
                left: `${shot.lane * 33.333 + 16.666}%`,
                backgroundColor: shot.isFinish ? '#FBBF24' : shot.colorHex,
                boxShadow: `0 0 ${shot.isFinish ? 12 : 7}px ${
                  shot.isFinish ? '#FBBF24' : shot.colorHex
                }`,
              }}
              className={`-translate-x-1/2 pointer-events-none absolute z-15 ${
                shot.isFinish ? 'w-2.5 h-10' : 'w-1.5 h-6'
              }`}
            />
          );
        })}

        {/* Letter Impact Micro-Sparks */}
        {impactSparks.map((sp) => (
          <div
            key={sp.id}
            style={{
              top: `${sp.yPercent}%`,
              left: `${sp.lane * 33.333 + 16.666}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
          >
            <div
              style={{ borderColor: sp.colorHex, backgroundColor: '#FDE68A' }}
              className="w-3.5 h-3.5 border animate-beam"
            />
          </div>
        ))}

        {/* Multi-Stage 16-Bit Pixel Explosions (Shockwave + Core + Radial Sparks) */}
        {explosions.map((exp) => (
          <div
            key={exp.id}
            style={{
              top: `${exp.yPercent}%`,
              left: `${exp.lane * 33.333 + 16.666}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-25 pointer-events-none flex items-center justify-center"
          >
            {/* Expanding outer shockwave ring */}
            <div
              style={{ borderColor: exp.colorHex }}
              className="absolute w-16 h-16 border-4 animate-shockwave"
            />
            {/* Inner bright flash core */}
            <div
              style={{
                borderColor: '#FBBF24',
                backgroundColor: exp.isBreach
                  ? 'rgba(251, 113, 133, 0.45)'
                  : 'rgba(253, 230, 138, 0.45)',
              }}
              className="w-10 h-10 border-2 animate-beam"
            />
            {/* Radial pixel debris sparks */}
            {exp.sparks.map((spark, sIdx) => (
              <span
                key={sIdx}
                style={
                  {
                    width: `${spark.size}px`,
                    height: `${spark.size}px`,
                    backgroundColor: spark.color,
                    '--dx': `${spark.dx}px`,
                    '--dy': `${spark.dy}px`,
                  } as React.CSSProperties
                }
                className="absolute animate-spark"
              />
            ))}
          </div>
        ))}

        {/* Floating Arcade Score & Combo Popups */}
        {scorePopups.map((pop) => (
          <div
            key={pop.id}
            style={{
              top: `${pop.yPercent}%`,
              left: `${pop.lane * 33.333 + 16.666}%`,
            }}
            className="absolute z-30 pointer-events-none animate-float-score text-center"
          >
            <div
              style={{ color: pop.colorHex, textShadow: '2px 2px 0 #060710' }}
              className="font-display text-sm font-bold whitespace-nowrap"
            >
              {pop.text}
            </div>
            {pop.subtext && (
              <div
                style={{ textShadow: '1px 1px 0 #060710' }}
                className="font-mono text-[11px] font-bold text-[#FBBF24] whitespace-nowrap"
              >
                {pop.subtext}
              </div>
            )}
          </div>
        ))}

        {/* Falling Enemy Packets (Color-coded per System) */}
        {packets.map((pkt) => {
          const isLocked = pkt.uid === lockedUid;
          const cmd = pkt.entry.command;
          const typedPart = isLocked ? typedBuffer : '';
          const isMission = arcadeMode === 'comprehension';
          const isHitFlash = Date.now() < pkt.hitFlashUntil;
          const pktTheme = entryTheme(pkt.entry);

          // COMMAND-HERO : compensation de latence audio — le visuel avance d'autant
          // que la latence mesurée, pour rester calé sur la musique perçue.
          const latencyOffset = pkt.speed * speedRef.current * TEMPO_FACTOR * (audioLatencyMs / 1000);
          return (
            <div
              key={pkt.uid}
              style={{
                top: `${Math.min(96, pkt.yPercent + latencyOffset)}%`,
                left: `${pkt.lane * 33.333 + 2}%`,
                width: '29.333%',
              }}
              className={`absolute p-2.5 rounded-xs border-2 border-l-4 transition-colors ${
                isHitFlash
                  ? 'bg-[#22C55E]/25 border-[#4ADE80] shadow-[4px_4px_0px_#060710] z-20'
                  : isLocked
                  ? 'bg-[#232A4A] border-[#FBBF24] shadow-[4px_4px_0px_#060710] z-20'
                  : `bg-[#181B30]/95 ${pktTheme.borderClass} shadow-[3px_3px_0px_#060710] z-10`
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 mb-1">
                <span className={`truncate ${pktTheme.textClass} font-bold flex items-center gap-1.5`}>
                  <span className={`w-2 h-2 inline-block shrink-0 ${pktTheme.swatchBgClass}`} aria-hidden="true" />
                  <span className="truncate">{entryLabel(pkt.entry)}</span>
                </span>
                {isLocked && (
                  <span className="text-[#FBBF24] font-bold whitespace-nowrap">
                    Verrouillé
                  </span>
                )}
              </div>

              {isMission ? (
                <div>
                  <div className="text-xs font-medium text-[#FDE68A] mb-1.5 leading-snug">
                    {pkt.entry.summary}
                  </div>
                  <div className="font-mono text-xs bg-[#090A14] px-2 py-1 rounded-xs border border-[#2A3257] break-all">
                    <span className="text-[#4ADE80] font-bold">{typedPart}</span>
                    <span className="text-slate-400">
                      {cmd
                        .slice(typedPart.length)
                        .split('')
                        .map((ch, idx) =>
                          typedPart.length + idx < pkt.hintRevealed
                            ? ch
                            : ch === ' '
                            ? ' '
                            : '•'
                        )
                        .join('')}
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="font-mono text-xs sm:text-sm bg-[#090A14] px-2.5 py-1.5 rounded-xs border border-[#2A3257] break-all">
                    <span className="text-[#4ADE80] font-bold">{typedPart}</span>
                    {isLocked && typedPart.length < cmd.length && (
                      <span className="bg-[#38BDF8] text-[#060710] font-bold px-0.5">
                        {cmd[typedPart.length]}
                      </span>
                    )}
                    <span className="text-slate-100">
                      {cmd.slice(isLocked ? typedPart.length + 1 : 0)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1 truncate">
                    {pkt.entry.summary}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Moving 16-Bit Player Spaceship at Bottom */}
        <div
          style={{
            left: `${shipLane * 33.333 + 16.666}%`,
          }}
          className="absolute bottom-11 -translate-x-1/2 z-20 pointer-events-none transition-[left] duration-150 ease-out"
        >
          <PixelSpaceship firing={shipFiring} />
        </div>

        {/* Bottom Defense Horizon Line */}
        <div className="absolute bottom-0 inset-x-0 h-10 bg-[#131629] border-t-2 border-[#38BDF8] px-5 flex items-center justify-between text-xs text-[#38BDF8]">
          <div className="flex items-center gap-2 font-bold">
            <Shield className="w-4 h-4 text-[#4ADE80]" />
            <span>
              Niv. {level}/10 · {currentSpec.title}
            </span>
          </div>
          <div className="text-slate-300 hidden sm:block">
            {arcadeMode === 'comprehension'
              ? 'Chaque lettre tire sur la cible · Tab = Indice'
              : 'Tapez pour verrouiller et tirer · Tab = Changer de cible · Échap = Pause'}
          </div>
        </div>

        {(gameState === 'PAUSED' ||
          gameState === 'GAME_OVER' ||
          gameState === 'VICTORY') && (
          <div className="absolute inset-0 bg-[#090A14]/92 z-30 flex items-center justify-center p-6">
            <div className="max-w-md w-full pixel-box rounded-sm p-6 text-center">
              {gameState === 'VICTORY' && (
                <Trophy className="w-10 h-10 text-[#FBBF24] mx-auto mb-2" />
              )}
              <h2 className="text-xl font-bold text-[#FBBF24] mb-1">
                {gameState === 'PAUSED'
                  ? 'Pause'
                  : gameState === 'VICTORY'
                  ? 'Victoire · Niveau 10 terminé !'
                  : `Game Over · Niveau ${level}/10`}
              </h2>
              <p className="text-sm text-slate-300 mb-5">
                {gameState === 'PAUSED'
                  ? 'Ajustez la vitesse ou reprenez la défense.'
                  : gameState === 'VICTORY'
                  ? 'Toutes les vagues des 10 niveaux ont été détruites. Statistiques enregistrées.'
                  : 'Le bouclier serveur a cédé. Bilan enregistré dans votre Fiche Joueur.'}
              </p>

              <div className="grid grid-cols-2 gap-3 text-left mb-6">
                <div className="p-3 rounded-xs bg-[#0F1122] border border-[#2A3257]">
                  <div className="text-xs text-slate-400">Score</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#38BDF8]">
                    {score}
                  </div>
                </div>
                <div className="p-3 rounded-xs bg-[#0F1122] border border-[#2A3257]">
                  <div className="text-xs text-slate-400">Commandes</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#4ADE80]">
                    {clearedCount}
                  </div>
                </div>
                <div className="p-3 rounded-xs bg-[#0F1122] border border-[#2A3257]">
                  <div className="text-xs text-slate-400">Combo max</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#FBBF24]">
                    {bestCombo}
                  </div>
                </div>
                <div className="p-3 rounded-xs bg-[#0F1122] border border-[#2A3257]">
                  <div className="text-xs text-slate-400">Vitesse / Préc.</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-slate-100">
                    {wpm} · {accuracy}%
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                {gameState === 'PAUSED' && (
                  <button
                    type="button"
                    onClick={() => {
                      setGameState('PLAYING');
                      setTimeout(() => inputRef.current?.focus(), 40);
                    }}
                    className="flex-1 py-2.5 px-4 bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#060710] font-bold text-sm rounded-xs pixel-btn whitespace-nowrap cursor-pointer"
                  >
                    Reprendre
                  </button>
                )}
                <button
                  type="button"
                  onClick={startGame}
                  className="flex-1 py-2.5 px-4 bg-[#4ADE80] hover:bg-[#22C55E] text-[#060710] font-bold text-sm rounded-xs pixel-btn flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Rejouer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGameState('TITLE_MENU')}
                  className="py-2.5 px-4 bg-[#232A4A] hover:bg-[#353E6B] text-slate-100 text-sm font-bold rounded-xs pixel-btn whitespace-nowrap cursor-pointer"
                >
                  Deck
                </button>
                <button
                  type="button"
                  onClick={onExitToCenter}
                  className="py-2.5 px-4 bg-[#232A4A] hover:bg-[#353E6B] text-slate-100 text-sm font-bold rounded-xs pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#FBBF24]" />
                  Arcade Center
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {nextCount > 0 && <NextQueuePanel entries={nextPreview} />}
      </div>

      {/* Barre de saisie en bas + dernière commande neutralisée */}
      <div className="pixel-box rounded-sm px-4 py-2 flex items-center gap-3 shrink-0">
        <span className="font-mono font-bold text-[#4ADE80] select-none" aria-hidden="true">›</span>
        {lockedPkt ? (
          <code className="font-mono text-xs sm:text-sm bg-[#090A14] px-2.5 py-1 rounded-xs border border-[#2A3257] break-all min-w-0 truncate">
            <span className="text-[#4ADE80] font-bold">{typedBuffer}</span>
            {typedBuffer.length < lockedPkt.entry.command.length && (
              <span className="bg-[#38BDF8] text-[#060710] font-bold px-0.5">{lockedPkt.entry.command[typedBuffer.length]}</span>
            )}
            <span className="text-slate-100">{lockedPkt.entry.command.slice(typedBuffer.length + 1)}</span>
          </code>
        ) : (
          <span className="text-xs text-slate-400 truncate">
            Tapez la première lettre d’une commande pour aligner le canon et tirer.
          </span>
        )}
        <span className="ml-auto text-[11px] text-slate-400 truncate max-w-[40%] hidden md:block">
          {lastNeutralized
            ? `${lastNeutralized.command} — ${lastNeutralized.summary}`
            : 'Échap = Pause · Tab = Changer de cible'}
        </span>
      </div>
    </div>
  );
};
