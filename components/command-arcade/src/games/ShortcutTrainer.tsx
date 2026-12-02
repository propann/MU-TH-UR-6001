import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  HelpCircle,
  Keyboard,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { SHORTCUTS_CURRICULUM } from '../catalog/shortcutsCurriculum';
import type {
  ShortcutEntry,
  ShortcutMastery,
  ShortcutSystem,
} from '../engine/types';
import { soundFx } from '../audio/soundFx';
import { getShortcutSystemTheme } from '../themes/systemThemes';
import { initialSelection, loadStored, needsReview, saveStored } from '../engine/deckSelection';
import { CheckChip } from './DeckPicker';

const STORAGE_SHORTCUT_SYSTEMS = 'tr9.shortcuts.systems';

/**
 * @file ShortcutTrainer.tsx
 * @description Entraîneur interactif de raccourcis clavier (Omarchy/Hyprland, Linux,
 * Windows 11, macOS) avec capture clavier réelle, simulation Super->Alt et mode Quiz.
 */

interface ShortcutTrainerProps {
  shortcutMastery: Record<string, ShortcutMastery>;
  simulateSuperWithAlt: boolean;
  onRecordShortcut: (shortcutId: string, success: boolean) => void;
  initialShortcutId?: string | null;
}

const SYSTEMS: ShortcutSystem[] = [
  'Omarchy (Hyprland)',
  'Linux & Terminal',
  'Windows 11',
  'macOS',
];

/** Normalise une touche physique AZERTY/QWERTY vers les libellés canoniques du curriculum. */
function normalizePhysicalKey(key: string, code: string): string {
  if (key === ' ') return 'Space';
  if (key === 'Enter') return 'Return';
  if (key === 'Escape') return 'Escape';
  if (key === 'ArrowRight') return 'ArrowRight';
  if (key === 'ArrowLeft') return 'ArrowLeft';
  if (key === 'ArrowUp') return 'ArrowUp';
  if (key === 'ArrowDown') return 'ArrowDown';
  if (code.startsWith('Digit')) return code.replace('Digit', '');
  if (key.length === 1) return key.toUpperCase();
  return key;
}

/**
 * Exercice interactif de raccourcis clavier avec validation par combinaison ou alias texte.
 */
export const ShortcutTrainer: React.FC<ShortcutTrainerProps> = ({
  shortcutMastery,
  simulateSuperWithAlt,
  onRecordShortcut,
  initialShortcutId,
}) => {
  const [selectedSystems, setSelectedSystems] = useState<Set<ShortcutSystem>>(() =>
    initialSelection(loadStored<unknown>(STORAGE_SHORTCUT_SYSTEMS, null), SYSTEMS)
  );
  const [reviewOnly, setReviewOnly] = useState(false);
  const [quizMode, setQuizMode] = useState<'guided' | 'recall'>('guided');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [typedAlias, setTypedAlias] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [hasErrorFlash, setHasErrorFlash] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [randomOrder, setRandomOrder] = useState<boolean>(!initialShortcutId);
  const [shuffleSeed, setShuffleSeed] = useState(1);

  const deck = useMemo(() => {
    let base: ShortcutEntry[] = SHORTCUTS_CURRICULUM.filter((s) =>
      selectedSystems.has(s.system)
    );
    if (reviewOnly) {
      const weak = base.filter((s) => needsReview(shortcutMastery[s.id]));
      if (weak.length > 0) base = weak;
    }

    if (!randomOrder) return base;
    const copy = [...base];
    let seed = shuffleSeed * 2654435761 + copy.length;
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [selectedSystems, reviewOnly, shortcutMastery, randomOrder, shuffleSeed]);

  useEffect(
    () => saveStored(STORAGE_SHORTCUT_SYSTEMS, Array.from(selectedSystems)),
    [selectedSystems]
  );

  useEffect(() => {
    if (initialShortcutId) {
      const target = SHORTCUTS_CURRICULUM.find((s) => s.id === initialShortcutId);
      if (target) {
        setRandomOrder(false);
        setReviewOnly(false);
        setSelectedSystems(new Set([target.system]));
        const filtered = SHORTCUTS_CURRICULUM.filter((s) => s.system === target.system);
        const idx = filtered.findIndex((s) => s.id === initialShortcutId);
        if (idx >= 0) setCurrentIndex(idx);
      }
    }
  }, [initialShortcutId]);

  const currentShortcut: ShortcutEntry =
    deck[currentIndex % deck.length] ?? SHORTCUTS_CURRICULUM[0];
  const activeTheme = getShortcutSystemTheme(currentShortcut.system);

  const resetAttempt = () => {
    setTypedAlias('');
    setStatusMessage(null);
    setShowHint(false);
  };

  const nextShortcut = () => {
    setCurrentIndex((i) => (i + 1) % deck.length);
    resetAttempt();
  };

  const triggerSuccess = (label: string) => {
    soundFx.playCommandSuccess();
    setStreak((s) => s + 1);
    onRecordShortcut(currentShortcut.id, true);
    setStatusMessage(`Validé (${label}) : ${currentShortcut.keys.join(' + ')}`);
    setTimeout(() => {
      setCurrentIndex((i) => (i + 1) % deck.length);
      resetAttempt();
    }, 650);
  };

  const triggerError = (reason: string) => {
    soundFx.playKeyError();
    setStreak(0);
    onRecordShortcut(currentShortcut.id, false);
    setHasErrorFlash(true);
    setStatusMessage(reason);
    setTimeout(() => setHasErrorFlash(false), 180);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (deck.length === 0) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const isModifierOnly = ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(e.key);
      if (isModifierOnly) return;

      const hasMod = e.ctrlKey || e.altKey || e.metaKey;
      if (!hasMod && e.key !== 'Escape') return;

      e.preventDefault();

      const pressedSet = new Set<string>();
      if (e.ctrlKey) pressedSet.add('Ctrl');
      if (e.shiftKey) pressedSet.add('Shift');
      if (e.metaKey) pressedSet.add('Super');
      if (e.altKey) {
        if (simulateSuperWithAlt && !currentShortcut.keys.includes('Alt')) {
          pressedSet.add('Super');
        } else {
          pressedSet.add('Alt');
        }
      }

      const mainKey = normalizePhysicalKey(e.key, e.code);
      pressedSet.add(mainKey);

      const expectedSet = new Set(currentShortcut.keys.map((k) => k.toUpperCase()));
      const actualUpper = new Set(Array.from(pressedSet).map((k) => k.toUpperCase()));

      if (
        expectedSet.size === actualUpper.size &&
        Array.from(expectedSet).every((k) => actualUpper.has(k))
      ) {
        triggerSuccess('Clavier');
      } else {
        triggerError(
          `Reçu : ${Array.from(pressedSet).join(' + ')} (attendu : ${currentShortcut.keys.join(' + ')})`
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleAliasSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedAlias.trim().toLowerCase().replace(/\s+/g, '+');
    if (!cleaned) return;
    if (cleaned === currentShortcut.arcadeAlias.toLowerCase()) {
      triggerSuccess('Saisie');
    } else {
      triggerError(
        `Attendu : ${currentShortcut.arcadeAlias} (ou utilisez votre clavier)`
      );
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-lg md:text-xl font-bold text-[#FBBF24]">
            Raccourcis Clavier · Multi-OS
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">
            {simulateSuperWithAlt
              ? 'Utilisez Alt à la place de Super/Win (réglable dans Réglages) ou tapez le raccourci.'
              : 'Exécutez directement la combinaison ou tapez l’alias.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 pixel-box-dark rounded-xs">
            <button
              type="button"
              onClick={() => {
                setQuizMode('guided');
                resetAttempt();
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-xs transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                quizMode === 'guided'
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
                setQuizMode('recall');
                resetAttempt();
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-xs transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                quizMode === 'recall'
                  ? 'bg-[#FBBF24] text-[#060710]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Quiz</span>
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
              resetAttempt();
            }}
            title="Mélanger aléatoirement les raccourcis"
            className={`px-3 py-1.5 text-xs font-bold rounded-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-2 ${
              randomOrder
                ? 'bg-[#181B30] border-[#4ADE80] text-[#4ADE80]'
                : 'pixel-box-dark text-slate-300 hover:text-white'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Aléatoire</span>
          </button>
        </div>
      </div>

      {/* Systèmes à cocher (plusieurs possibles) */}
      <div className="flex flex-wrap items-center gap-1.5 p-2.5 pixel-box-dark rounded-sm mb-4">
        <span className="text-[11px] font-bold text-[#C084FC] mr-1">Systèmes</span>
        {SYSTEMS.map((sys) => {
          const theme = getShortcutSystemTheme(sys);
          return (
            <CheckChip
              key={sys}
              label={sys}
              checked={selectedSystems.has(sys)}
              onToggle={() => {
                setSelectedSystems((prev) => {
                  const next = new Set(prev);
                  if (next.has(sys)) next.delete(sys);
                  else next.add(sys);
                  return next;
                });
                setCurrentIndex(0);
                resetAttempt();
              }}
              swatchClass={theme.swatchBgClass}
              activeClass={theme.activeBgClass}
              count={SHORTCUTS_CURRICULUM.filter((s) => s.system === sys).length}
            />
          );
        })}
        <button
          type="button"
          onClick={() => {
            setSelectedSystems(new Set(SYSTEMS));
            setCurrentIndex(0);
            resetAttempt();
          }}
          className="px-2 py-0.5 text-[11px] rounded-xs border border-[#353E6B] bg-[#0F1122] text-slate-300 hover:text-white cursor-pointer"
        >
          Tout cocher
        </button>
        <button
          type="button"
          aria-pressed={reviewOnly}
          onClick={() => {
            setReviewOnly((v) => !v);
            setCurrentIndex(0);
            resetAttempt();
          }}
          className={`ml-1 px-2.5 py-1 text-xs rounded-xs border-2 transition-colors whitespace-nowrap cursor-pointer ${
            reviewOnly
              ? 'bg-[#F472B6] border-[#FCE7F3] text-[#060710] font-bold'
              : 'bg-[#0F1122] border-[#353E6B] text-slate-300 hover:border-[#526099]'
          }`}
        >
          À réviser
        </button>
        <span className="text-[11px] text-slate-400 ml-auto">{deck.length} raccourcis</span>
      </div>

      {deck.length === 0 ? (
        <div className="pixel-box rounded-sm p-8 text-center text-slate-300">
          <p className="text-base font-bold text-[#FBBF24] mb-1">Aucun système coché</p>
          <p className="text-sm">Coche au moins un système ci-dessus.</p>
        </div>
      ) : (
      <div
        className={`pixel-box rounded-sm p-6 border-l-4 transition-colors ${
          hasErrorFlash ? 'border-[#F43F5E] animate-shake' : activeTheme.borderClass
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className={`w-2.5 h-2.5 inline-block ${activeTheme.swatchBgClass}`} aria-hidden="true" />
            <Keyboard className={`w-4 h-4 ${activeTheme.textClass}`} />
            <span className={`font-bold ${activeTheme.textClass}`}>{currentShortcut.system}</span>
            <span aria-hidden="true">·</span>
            <span>{currentShortcut.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {(currentIndex % deck.length) + 1} / {deck.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FBBF24] font-bold">
              Série {streak}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {quizMode === 'recall' && (
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="px-2.5 py-1 text-xs text-[#FBBF24] bg-[#0F1122] border border-[#353E6B] rounded-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{showHint ? 'Masquer' : 'Indice'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={resetAttempt}
              className="px-2.5 py-1 text-xs text-slate-200 bg-[#0F1122] border border-[#353E6B] rounded-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Effacer</span>
            </button>
            <button
              type="button"
              onClick={nextShortcut}
              className="px-2.5 py-1 text-xs text-slate-200 bg-[#0F1122] border border-[#353E6B] rounded-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Suivant</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <h2 className="text-lg md:text-xl font-bold text-[#FBBF24] mb-2">
          {currentShortcut.action}
        </h2>
        <p className="text-sm text-slate-200 leading-relaxed mb-6">
          {currentShortcut.explanation}
        </p>

        <div className={`flex flex-wrap items-center justify-between gap-4 p-5 rounded-xs bg-[#090A14] border-2 border-[#2A3257] border-l-4 ${activeTheme.borderClass} mb-4 crt-scanlines`}>
          <div className="flex flex-wrap items-center gap-2">
            {quizMode === 'guided' || showHint ? (
              currentShortcut.keys.map((k, idx) => (
                <React.Fragment key={k}>
                  {idx > 0 && <span className="text-[#FBBF24] font-bold text-lg">+</span>}
                  <kbd className={`px-4 py-2.5 rounded-xs bg-[#232A4A] border-2 ${activeTheme.borderClass} text-[#E0F2FE] font-mono text-base font-bold shadow-[0_3px_0_#060710]`}>
                    {k}
                  </kbd>
                </React.Fragment>
              ))
            ) : (
              <span className="text-sm text-[#FBBF24] font-medium">
                Mode Quiz : exécutez la combinaison ({currentShortcut.keys.length} touches) ou tapez son alias.
              </span>
            )}
          </div>

          <form onSubmit={handleAliasSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={typedAlias}
              onChange={(e) => setTypedAlias(e.target.value)}
              placeholder={`Tapez "${currentShortcut.arcadeAlias}"`}
              className="px-3 py-2 rounded-xs bg-[#181B30] border-2 border-[#353E6B] text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] w-52"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xs bg-[#4ADE80] hover:bg-[#22C55E] text-[#060710] text-xs font-bold pixel-btn whitespace-nowrap cursor-pointer"
            >
              Valider
            </button>
          </form>
        </div>

        {statusMessage && (
          <div
            className={`p-3 rounded-xs border-2 text-xs font-bold ${
              statusMessage.startsWith('Validé')
                ? 'bg-[#22C55E]/15 border-[#4ADE80]/50 text-[#86EFAC]'
                : 'bg-[#F43F5E]/15 border-[#F43F5E]/50 text-[#FECDD3]'
            }`}
          >
            {statusMessage}
          </div>
        )}
      </div>
      )}
    </div>
  );
};
