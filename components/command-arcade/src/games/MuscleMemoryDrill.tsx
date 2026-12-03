import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, RotateCcw, Eye, EyeOff, ArrowRight, Shuffle, Lock } from 'lucide-react';
import type {
  CommandCategory,
  CommandEntry,
  CommandMastery,
  DifficultyLevel,
  KeyboardLayoutType,
} from '../engine/types';
import { soundFx } from '../audio/soundFx';
import { getCategoryTheme } from '../themes/systemThemes';
import {
  CATEGORY_ORDER,
  initialSelection,
  LEVEL_NAMES,
  UNLOCK_RATIO,
  MASTERY_SUCCESSES,
  computeLevelProgress,
  filterByCategories,
  isMastered,
  loadStored,
  needsReview,
  orderedCategories,
  saveStored,
} from '../engine/deckSelection';
import { DeckPicker } from './DeckPicker';

type LevelMode = 'progressif' | 'tous' | DifficultyLevel;

const LEVEL_OPTIONS: { value: LevelMode; label: string }[] = [
  { value: 'progressif', label: 'Progressif' },
  { value: 1, label: 'Niv 1' },
  { value: 2, label: 'Niv 2' },
  { value: 3, label: 'Niv 3' },
  { value: 'tous', label: 'Tous' },
];

const STORAGE_DRILL_CATEGORIES = 'tr9.drill.categories.v2';
const STORAGE_DRILL_LEVEL = 'tr9.drill.level';

/**
 * @file MuscleMemoryDrill.tsx
 * @description Module d'entraînement à la frappe CLI (Guidé / Rappel) avec
 * calcul MPM, précision, suivi des erreurs par caractère et repères AltGr AZERTY.
 */

interface MuscleMemoryDrillProps {
  commands: CommandEntry[];
  masteryMap: Record<string, CommandMastery>;
  initialCommandId?: string | null;
  layout: KeyboardLayoutType;
  soundMuted: boolean;
  onToggleMute: () => void;
  onRecordResult: (
    commandId: string,
    success: boolean,
    wpm: number,
    charErrors: Record<string, number>
  ) => void;
}

type DrillMode = 'guided' | 'recall';

/** Correspondances AltGr AZERTY FR affichées lors de la frappe des symboles shell. */
const AZERTY_ALTGR_HINTS: Record<string, string> = {
  '~': 'AltGr + é (2)',
  '#': 'AltGr + " (3)',
  '{': "AltGr + ' (4)",
  '[': 'AltGr + ( (5)',
  '|': 'AltGr + - (6)',
  '`': 'AltGr + è (7)',
  '\\': 'AltGr + _ (8)',
  '^': 'AltGr + ç (9)',
  '@': 'AltGr + à (0)',
  ']': 'AltGr + )',
  '}': 'AltGr + =',
};

/**
 * Zone d'entraînement clavier directe avec filtrage par domaine ou cartes à réviser.
 */
export const MuscleMemoryDrill: React.FC<MuscleMemoryDrillProps> = ({
  commands,
  masteryMap,
  initialCommandId,
  layout,
  soundMuted,
  onToggleMute,
  onRecordResult,
}) => {
  const [selectedCats, setSelectedCats] = useState<Set<CommandCategory>>(
    () => initialSelection(loadStored<unknown>(STORAGE_DRILL_CATEGORIES, null), CATEGORY_ORDER)
  );
  const [levelMode, setLevelMode] = useState<LevelMode>(() =>
    loadStored<LevelMode>(STORAGE_DRILL_LEVEL, 'progressif')
  );
  const [reviewOnly, setReviewOnly] = useState(false);
  // Photo de la maîtrise prise quand le deck change : l'ordre des cartes ne bouge pas
  // pendant qu'on s'entraîne, seules les barres de progression bougent en direct.
  const [masterySnapshot, setMasterySnapshot] = useState(masteryMap);
  const [levelBanner, setLevelBanner] = useState<string | null>(null);
  const [drillMode, setDrillMode] = useState<DrillMode>('guided');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [hasErrorFlash, setHasErrorFlash] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [errorCount, setErrorCount] = useState(0);
  const [charErrors, setCharErrors] = useState<Record<string, number>>({});
  const [sessionStreak, setSessionStreak] = useState(0);
  const [lastWpm, setLastWpm] = useState<number>(0);
  const [completedBanner, setCompletedBanner] = useState<string | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [randomOrder, setRandomOrder] = useState<boolean>(!initialCommandId);
  const [shuffleSeed, setShuffleSeed] = useState(1);

  const inputRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => orderedCategories(commands), [commands]);

  const counts = useMemo(() => {
    const r: Partial<Record<CommandCategory, number>> = {};
    commands.forEach((c) => {
      r[c.category] = (r[c.category] || 0) + 1;
    });
    return r;
  }, [commands]);

  // Cartes des domaines cochés (vide si rien n'est coché)
  const scoped = useMemo(
    () => filterByCategories(commands, selectedCats),
    [commands, selectedCats]
  );

  const liveProgress = useMemo(
    () => computeLevelProgress(scoped, masteryMap),
    [scoped, masteryMap]
  );
  const snapshotUnlocked = useMemo(
    () => computeLevelProgress(scoped, masterySnapshot).unlockedLevel,
    [scoped, masterySnapshot]
  );

  const activeDeck = useMemo(() => {
    let base =
      levelMode === 'progressif'
        ? scoped.filter((c) => c.difficulty <= snapshotUnlocked)
        : levelMode === 'tous'
        ? scoped
        : scoped.filter((c) => c.difficulty === levelMode);
    if (base.length === 0) base = scoped;

    if (reviewOnly) {
      const weak = base.filter((c) => needsReview(masterySnapshot[c.id]));
      if (weak.length > 0) base = weak;
    }

    let deck = [...base];
    if (randomOrder) {
      let seed = shuffleSeed * 2654435761 + deck.length;
      for (let i = deck.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
    }

    // Parcours progressif : d'abord les cartes pas encore maîtrisées, niveau le plus
    // simple en premier ; les cartes déjà maîtrisées passent en fin de deck (révision).
    if (levelMode === 'progressif') {
      deck = deck.sort(
        (a, b) =>
          Number(isMastered(masterySnapshot[a.id])) -
            Number(isMastered(masterySnapshot[b.id])) || a.difficulty - b.difficulty
      );
    }
    return deck;
  }, [scoped, levelMode, snapshotUnlocked, reviewOnly, masterySnapshot, randomOrder, shuffleSeed]);

  // Nouveau deck : on reprend une photo de la maîtrise et on repart de la première carte
  useEffect(() => {
    setMasterySnapshot(masteryMap);
    setCurrentIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCats, levelMode, reviewOnly, shuffleSeed]);

  useEffect(() => saveStored(STORAGE_DRILL_CATEGORIES, Array.from(selectedCats)), [selectedCats]);
  useEffect(() => saveStored(STORAGE_DRILL_LEVEL, levelMode), [levelMode]);

  // Un niveau vient de se débloquer : bannière et deck mis à jour
  const scopeKey = Array.from(selectedCats).sort().join('|');
  const prevScopeRef = useRef(scopeKey);
  const prevUnlockedRef = useRef(liveProgress.unlockedLevel);
  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      prevUnlockedRef.current = liveProgress.unlockedLevel;
      return;
    }
    if (liveProgress.unlockedLevel > prevUnlockedRef.current) {
      const lvl = liveProgress.unlockedLevel;
      setLevelBanner(`Niveau ${lvl} débloqué : ${LEVEL_NAMES[lvl]} ! De nouvelles cartes arrivent.`);
      setTimeout(() => setLevelBanner(null), 5000);
      if (levelMode === 'progressif') setMasterySnapshot(masteryMap);
    }
    prevUnlockedRef.current = liveProgress.unlockedLevel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveProgress.unlockedLevel, scopeKey]);

  // Venir de la Bibliothèque sur une carte précise : on ouvre son domaine, tous niveaux
  useEffect(() => {
    if (!initialCommandId) return;
    const target = commands.find((c) => c.id === initialCommandId);
    if (target && !activeDeck.some((c) => c.id === initialCommandId)) {
      setSelectedCats(new Set([target.category]));
      setLevelMode('tous');
      setReviewOnly(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCommandId]);

  useEffect(() => {
    if (initialCommandId) {
      const idx = activeDeck.findIndex((c) => c.id === initialCommandId);
      if (idx >= 0) {
        setCurrentIndex(idx);
        setTyped('');
        setStartTime(null);
        setErrorCount(0);
        setCharErrors({});
        setRevealedCount(0);
      }
    }
  }, [initialCommandId, activeDeck]);

  const currentCommand: CommandEntry | undefined =
    activeDeck.length > 0 ? activeDeck[currentIndex % activeDeck.length] : undefined;
  const activeTheme = getCategoryTheme(currentCommand?.category ?? '');

  const resetCurrentAttempt = () => {
    setTyped('');
    setStartTime(null);
    setErrorCount(0);
    setCharErrors({});
    setRevealedCount(0);
    setCompletedBanner(null);
    inputRef.current?.focus();
  };

  const advanceCommand = () => {
    setCurrentIndex((prev) => (prev + 1) % activeDeck.length);
    setTyped('');
    setStartTime(null);
    setErrorCount(0);
    setCharErrors({});
    setRevealedCount(0);
    setCompletedBanner(null);
    inputRef.current?.focus();
  };

  const activeTokenInfo = useMemo(() => {
    if (!currentCommand) return null;
    const pos = typed.length;
    let cursor = 0;
    for (const tk of currentCommand.tokens) {
      const idx = currentCommand.command.indexOf(tk.token, cursor);
      if (idx !== -1) {
        const end = idx + tk.token.length;
        if (pos >= idx && pos <= end) {
          return tk;
        }
        cursor = end;
      }
    }
    return currentCommand.tokens[0] ?? null;
  }, [currentCommand, typed]);

  const expectedChar =
    currentCommand && typed.length < currentCommand.command.length
      ? currentCommand.command[typed.length]
      : null;

  const azertyCue =
    layout === 'AZERTY' && expectedChar && AZERTY_ALTGR_HINTS[expectedChar]
      ? AZERTY_ALTGR_HINTS[expectedChar]
      : null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!currentCommand) return;

    if (e.key === 'Tab') {
      e.preventDefault();
      if (drillMode === 'recall') {
        setRevealedCount((prev) => Math.min(currentCommand.command.length, prev + 3));
      } else {
        advanceCommand();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      resetCurrentAttempt();
      return;
    }

    if (e.key === 'Backspace') {
      setTyped((prev) => prev.slice(0, -1));
      return;
    }

    if (e.key.length !== 1) return;
    e.preventDefault();

    const target = currentCommand.command;
    const nextIdx = typed.length;
    if (nextIdx >= target.length) return;

    if (!startTime) {
      setStartTime(Date.now());
    }

    const expected = target[nextIdx];
    if (e.key === expected) {
      soundFx.playKeyClick();
      const nextTyped = typed + e.key;
      setTyped(nextTyped);
      setHasErrorFlash(false);

      if (nextTyped === target) {
        const elapsedMin = Math.max(
          0.01,
          (Date.now() - (startTime ?? Date.now())) / 60000
        );
        const wpm = Math.round(target.length / 5 / elapsedMin);
        soundFx.playCommandSuccess();
        setLastWpm(wpm);
        setSessionStreak((s) => s + 1);
        onRecordResult(currentCommand.id, errorCount === 0, wpm, charErrors);
        setCompletedBanner(
          `Validé à ${wpm} MPM · ${
            errorCount === 0 ? 'Frappe parfaite' : `${errorCount} erreur(s)`
          }`
        );

        setTimeout(() => {
          setCurrentIndex((prev) => (prev + 1) % activeDeck.length);
          setTyped('');
          setStartTime(null);
          setErrorCount(0);
          setCharErrors({});
          setRevealedCount(0);
          setCompletedBanner(null);
        }, 700);
      }
    } else {
      soundFx.playKeyError();
      setErrorCount((c) => c + 1);
      setSessionStreak(0);
      setCharErrors((prev) => ({
        ...prev,
        [expected]: (prev[expected] || 0) + 1,
      }));
      setHasErrorFlash(true);
      setTimeout(() => setHasErrorFlash(false), 180);
    }
  };

  const accuracy =
    typed.length + errorCount > 0
      ? Math.max(0, Math.round((typed.length / (typed.length + errorCount)) * 100))
      : 100;

  return (
    <div
      className="max-w-5xl mx-auto px-6 py-5"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-lg md:text-xl font-bold text-[#FBBF24]">
            Entraînement Commandes ({layout})
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">
            Tapez directement au clavier · Tab = Suivante / Indice · Échap = Effacer
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 pixel-box-dark rounded-xs">
            <button
              type="button"
              onClick={() => {
                setDrillMode('guided');
                resetCurrentAttempt();
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                drillMode === 'guided'
                  ? 'bg-[#38BDF8] text-[#060710]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Guidé</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDrillMode('recall');
                resetCurrentAttempt();
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                drillMode === 'recall'
                  ? 'bg-[#FBBF24] text-[#060710]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Rappel</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!randomOrder) {
                setRandomOrder(true);
              }
              setShuffleSeed((s) => s + 1);
              setCurrentIndex(0);
              resetCurrentAttempt();
            }}
            title="Mélanger aléatoirement les commandes"
            className={`px-3 py-1.5 text-xs font-bold rounded-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-2 ${
              randomOrder
                ? 'bg-[#181B30] border-[#4ADE80] text-[#4ADE80]'
                : 'pixel-box-dark text-slate-300 hover:text-white'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Aléatoire</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={soundMuted ? 'Activer le son' : 'Couper le son'}
            className="p-2 rounded-xs pixel-box-dark text-slate-200 hover:text-white cursor-pointer"
          >
            {soundMuted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Choix du deck : parcours, domaines (plusieurs), niveau et progression */}
      <div className="p-3 pixel-box-dark rounded-sm mb-4 space-y-2.5">
        <DeckPicker
          categories={categories}
          selected={selectedCats}
          counts={counts}
          onChange={(next) => {
            setSelectedCats(next);
            resetCurrentAttempt();
          }}
        />

        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[#2A3257]">
          <span className="text-[11px] font-bold text-[#4ADE80] w-[72px] shrink-0">Niveau</span>
          {LEVEL_OPTIONS.map((opt) => {
            const active = levelMode === opt.value;
            const locked =
              typeof opt.value === 'number' && opt.value > liveProgress.unlockedLevel;
            return (
              <button
                key={String(opt.value)}
                type="button"
                title={
                  opt.value === 'progressif'
                    ? 'Commence par le niveau 1 et débloque la suite au fur et à mesure'
                    : locked
                    ? 'Pas encore débloqué en mode progressif, mais tu peux t’y essayer'
                    : undefined
                }
                onClick={() => {
                  setLevelMode(opt.value);
                  resetCurrentAttempt();
                }}
                className={`px-2.5 py-1 text-xs rounded-xs border-2 transition-colors whitespace-nowrap flex items-center gap-1 cursor-pointer ${
                  active
                    ? 'bg-[#4ADE80] border-[#DCFCE7] text-[#060710] font-bold'
                    : 'bg-[#0F1122] border-[#353E6B] text-slate-300 hover:border-[#526099]'
                }`}
              >
                {locked && <Lock className="w-3 h-3" aria-hidden="true" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={reviewOnly}
            title="Ne garder que les cartes ratées ou pas encore maîtrisées"
            onClick={() => {
              setReviewOnly((v) => !v);
              resetCurrentAttempt();
            }}
            className={`ml-1 px-2.5 py-1 text-xs rounded-xs border-2 transition-colors whitespace-nowrap cursor-pointer ${
              reviewOnly
                ? 'bg-[#F472B6] border-[#FCE7F3] text-[#060710] font-bold'
                : 'bg-[#0F1122] border-[#353E6B] text-slate-300 hover:border-[#526099]'
            }`}
          >
            À réviser
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:pl-[78px]">
          {liveProgress.levels.map((lp) => {
            const pct = lp.total > 0 ? Math.round((lp.mastered / lp.total) * 100) : 0;
            return (
              <div
                key={lp.level}
                className={`px-2.5 py-1.5 bg-[#0F1122] border rounded-xs ${
                  lp.unlocked ? 'border-[#2A3257]' : 'border-[#1E2340] opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={`flex items-center gap-1 ${
                      lp.unlocked ? 'text-slate-200 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {!lp.unlocked && <Lock className="w-3 h-3" aria-hidden="true" />}
                    Niv {lp.level} · {LEVEL_NAMES[lp.level]}
                  </span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {lp.mastered}/{lp.total}
                  </span>
                </div>
                <div className="h-1.5 mt-1 bg-[#1E2340] rounded-xs overflow-hidden">
                  <div className="h-full bg-[#4ADE80]" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-400 sm:pl-[78px]">
          {levelMode === 'progressif'
            ? liveProgress.unlockedLevel < 3
              ? `Parcours progressif : ${
                  liveProgress.unlockedLevel === 1
                    ? 'niveau 1 pour commencer'
                    : `niveaux 1 à ${liveProgress.unlockedLevel}`
                }. Le niveau ${
                  liveProgress.unlockedLevel + 1
                } se débloque quand ${Math.round(UNLOCK_RATIO * 100)} % des cartes du niveau ${
                  liveProgress.unlockedLevel
                } sont maîtrisées (${MASTERY_SUCCESSES} frappes sans faute).`
              : 'Parcours progressif : les 3 niveaux sont débloqués. Les cartes pas encore maîtrisées passent en premier.'
            : levelMode === 'tous'
            ? 'Tous les niveaux mélangés.'
            : `Uniquement le niveau ${levelMode} · ${LEVEL_NAMES[levelMode]}.`}{' '}
          Deck actuel : {activeDeck.length} carte{activeDeck.length > 1 ? 's' : ''}.
        </p>

        {levelBanner && (
          <div className="p-2.5 rounded-xs bg-[#22C55E]/15 border-2 border-[#4ADE80]/60 text-[#86EFAC] text-sm font-bold">
            {levelBanner}
          </div>
        )}
      </div>

      {currentCommand ? (
      <>
      {/* Compact HUD Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div className="pixel-box rounded-sm px-4 py-2.5">
          <div className="text-[11px] text-slate-400">Vitesse</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#38BDF8]">
            {lastWpm} MPM
          </div>
        </div>
        <div className="pixel-box rounded-sm px-4 py-2.5">
          <div className="text-[11px] text-slate-400">Précision</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#4ADE80]">
            {accuracy}%
          </div>
        </div>
        <div className="pixel-box rounded-sm px-4 py-2.5">
          <div className="text-[11px] text-slate-400">Série</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#FBBF24]">
            {sessionStreak}
          </div>
        </div>
        <div className="pixel-box rounded-sm px-4 py-2.5">
          <div className="text-[11px] text-slate-400">Carte</div>
          <div className="text-lg font-mono font-bold tabular-nums text-slate-100">
            {(currentIndex % activeDeck.length) + 1} / {activeDeck.length}
          </div>
        </div>
      </div>

      {/* Main Typing Terminal Card */}
      <div
        className={`pixel-box rounded-sm p-6 border-l-4 transition-colors ${
          hasErrorFlash ? 'border-[#F43F5E] animate-shake' : activeTheme.borderClass
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className={`w-2.5 h-2.5 inline-block ${activeTheme.swatchBgClass}`} aria-hidden="true" />
            <span className={`font-bold ${activeTheme.textClass}`}>{currentCommand.category}</span>
            <span aria-hidden="true">·</span>
            <span>
              Niveau {currentCommand.difficulty} · {LEVEL_NAMES[currentCommand.difficulty]}
            </span>
            {isMastered(masteryMap[currentCommand.id]) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#4ADE80] font-bold">Maîtrisée</span>
              </>
            )}
            {azertyCue && drillMode === 'guided' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#FBBF24] font-bold">
                  Touche : {azertyCue}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetCurrentAttempt}
              className="px-2.5 py-1 text-xs text-slate-200 hover:text-white bg-[#0F1122] border border-[#353E6B] rounded-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Effacer</span>
            </button>
            <button
              type="button"
              onClick={advanceCommand}
              className="px-2.5 py-1 text-xs text-slate-200 hover:text-white bg-[#0F1122] border border-[#353E6B] rounded-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Suivante</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <h2 className="text-lg md:text-xl font-bold text-[#FBBF24] mb-1">
          {currentCommand.summary}
        </h2>
        <p className="text-sm text-slate-300 mb-5">{currentCommand.tssrContext}</p>

        <div
          className="relative bg-[#090A14] border-2 border-[#2A3257] rounded-xs p-5 font-mono text-xl md:text-2xl tracking-wide overflow-x-auto cursor-text crt-scanlines"
          onClick={() => inputRef.current?.focus()}
        >
          <input
            ref={inputRef}
            type="text"
            value=""
            onChange={() => {}}
            onKeyDown={handleKeyDown}
            autoFocus
            aria-label="Zone de frappe de la commande"
            className="opacity-0 absolute inset-0 w-full h-full cursor-text"
          />

          <div className="flex items-center flex-wrap gap-y-2 pointer-events-none">
            <span className="text-[#FBBF24] mr-3 select-none font-bold">$</span>
            {currentCommand.command.split('').map((char, idx) => {
              const isTyped = idx < typed.length;
              const isCursor = idx === typed.length;
              const isRevealed =
                drillMode === 'guided' || isTyped || idx < revealedCount;

              return (
                <span
                  key={idx}
                  className={`relative inline-block min-w-[0.6ch] ${
                    isTyped
                      ? 'text-[#4ADE80] font-bold'
                      : isCursor
                      ? 'text-[#060710] bg-[#38BDF8] font-bold px-0.5'
                      : isRevealed
                      ? 'text-slate-200'
                      : 'text-slate-600'
                  }`}
                >
                  {isRevealed ? (char === ' ' ? '\u00A0' : char) : char === ' ' ? '\u00A0' : '•'}
                </span>
              );
            })}
          </div>
        </div>

        <div className="mt-4 min-h-[54px] flex items-center justify-between gap-4">
          {completedBanner ? (
            <div className="w-full p-3 rounded-xs bg-[#22C55E]/15 border-2 border-[#4ADE80]/50 text-[#86EFAC] text-sm font-bold">
              {completedBanner}
            </div>
          ) : activeTokenInfo && drillMode === 'guided' ? (
            <div className="w-full p-3 rounded-xs bg-[#0F1122] border border-[#2A3257] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <code className="px-2 py-0.5 rounded-xs bg-[#38BDF8]/20 text-[#38BDF8] font-mono text-xs font-bold">
                  {activeTokenInfo.token}
                </code>
                <span className="text-xs font-bold text-[#FBBF24]">
                  {activeTokenInfo.role}
                </span>
              </div>
              <span className="text-xs text-slate-300">
                {activeTokenInfo.explanation}
              </span>
            </div>
          ) : (
            <div className="w-full p-3 rounded-xs bg-[#0F1122] border border-[#2A3257] flex items-center justify-between gap-2 text-xs text-slate-300">
              <span>
                Mode Rappel : tapez la commande de mémoire pour valider.
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRevealedCount((prev) =>
                    Math.min(currentCommand.command.length, prev + 3)
                  );
                }}
                className="text-[#FBBF24] hover:text-[#FDE68A] font-bold whitespace-nowrap cursor-pointer"
              >
                Indice (Tab)
              </button>
            </div>
          )}
        </div>
      </div>
      </>
      ) : (
        <div className="pixel-box rounded-sm p-8 text-center text-slate-300">
          <p className="text-base font-bold text-[#FBBF24] mb-1">Aucun deck coché</p>
          <p className="text-sm">
            Coche au moins un domaine de commandes ci-dessus, ou choisis un parcours.
          </p>
        </div>
      )}
    </div>
  );
};
