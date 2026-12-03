import React, { useRef, useState } from 'react';
import { CheckCircle2, HelpCircle, RotateCcw, Server, ArrowRight } from 'lucide-react';
import { TSSR_SCENARIOS } from '../catalog/tssrCurriculum';
import type { TssrScenario } from '../engine/types';
import { soundFx } from '../audio/soundFx';
import retroNetworkRackImg from '../assets/images/retro_network_rack_1794739944192.jpg';

/**
 * @file ScenarioLab.tsx
 * @description Laboratoire de missions TSSR simulées pas à pas (DNS, DHCP, Apache/Pare-feu)
 * avec affichage des sorties console et explications pédagogiques par étape.
 */

interface TerminalLogEntry {
  prompt: string;
  command: string;
  output: string[];
  explanation: string;
}

/** Console d'intervention guidée pour résoudre des incidents réseau/système TSSR. */
export const ScenarioLab: React.FC = () => {
  const [selectedScenario, setSelectedScenario] = useState<TssrScenario>(TSSR_SCENARIOS[0]);
  const [stepIndex, setStepIndex] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [logs, setLogs] = useState<TerminalLogEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [scenarioComplete, setScenarioComplete] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const currentStep = selectedScenario.steps[stepIndex];

  const switchScenario = (scenario: TssrScenario) => {
    setSelectedScenario(scenario);
    setStepIndex(0);
    setInputValue('');
    setLogs([]);
    setErrorMsg(null);
    setShowHint(false);
    setScenarioComplete(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scenarioComplete || !currentStep) return;

    const trimmed = inputValue.trim().replace(/\s+/g, ' ');
    if (!trimmed) return;

    const validTargets = [
      currentStep.expectedCommand,
      ...(currentStep.acceptedAliases || []),
    ].map((s) => s.trim().toLowerCase());

    if (validTargets.includes(trimmed.toLowerCase())) {
      soundFx.playCommandSuccess();
      setErrorMsg(null);
      setShowHint(false);
      setLogs((prev) => [
        ...prev,
        {
          prompt: currentStep.prompt,
          command: trimmed,
          output: currentStep.simulatedOutput,
          explanation: currentStep.explanation,
        },
      ]);
      setInputValue('');

      if (stepIndex + 1 >= selectedScenario.steps.length) {
        setScenarioComplete(true);
      } else {
        setStepIndex((i) => i + 1);
      }
    } else {
      soundFx.playKeyError();
      setErrorMsg(
        `Commande inattendue ("${trimmed}"). Vérifiez la syntaxe ou demandez un indice.`
      );
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#FBBF24]">
            Scénarios d'Intervention TSSR
          </h1>
          <p className="text-sm md:text-base text-slate-300 mt-1">
            Résolvez des pannes réelles étape par étape dans la console 16-bit.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5 mb-6">
        {TSSR_SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => switchScenario(sc)}
            className={`px-4 py-2.5 rounded-sm border-2 text-left transition-colors cursor-pointer ${
              selectedScenario.id === sc.id
                ? 'bg-[#232A4A] border-[#FBBF24] text-slate-100 shadow-[3px_3px_0px_#060710]'
                : 'bg-[#181B30] border-[#353E6B] text-slate-300 hover:border-[#526099]'
            }`}
          >
            <div className="text-xs text-[#38BDF8]">{sc.domain}</div>
            <div className="text-sm font-semibold whitespace-nowrap">{sc.title}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="pixel-box rounded-sm overflow-hidden">
            <div className="relative h-48 bg-[#0F1122] overflow-hidden border-b-2 border-[#353E6B]">
              <img
                src={retroNetworkRackImg}
                alt="Illustration pixel art 16-bit d'une baie réseau TSSR"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#181B30] via-[#181B30]/35 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
                <span className="font-semibold text-[#38BDF8]">{selectedScenario.domain}</span>
                <span className="font-mono tabular-nums text-[#FBBF24] font-bold">
                  Étape {Math.min(stepIndex + 1, selectedScenario.steps.length)} /{' '}
                  {selectedScenario.steps.length}
                </span>
              </div>
            </div>

            <div className="p-5">
              <h2 className="text-base font-bold text-[#FBBF24] mb-2">
                {selectedScenario.title}
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed mb-5">
                {selectedScenario.briefing}
              </p>

              <h3 className="text-xs font-bold text-[#38BDF8] mb-2.5">
                Chaîne réseau concernée
              </h3>
              <div className="space-y-2">
                {selectedScenario.nodes.map((node, idx) => {
                  const isActiveNode =
                    !scenarioComplete && currentStep?.nodeLabel === node.label;
                  return (
                    <div
                      key={node.id}
                      className={`p-3 rounded-xs border-2 flex items-center justify-between transition-colors ${
                        isActiveNode
                          ? 'bg-[#232A4A] border-[#38BDF8]'
                          : 'bg-[#0F1122] border-[#2A3257]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Server
                          className={`w-4 h-4 ${
                            isActiveNode ? 'text-[#38BDF8]' : 'text-slate-500'
                          }`}
                        />
                        <div>
                          <div className="text-sm font-semibold text-slate-100">
                            {node.label}
                          </div>
                          <div className="text-xs text-slate-400">{node.role}</div>
                        </div>
                      </div>
                      <span className="text-xs font-mono text-[#FBBF24]">
                        Nœud 0{idx + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#090A14] border-2 border-[#353E6B] shadow-[4px_4px_0px_#060710] rounded-sm flex flex-col overflow-hidden">
          <div className="px-5 py-3 bg-[#181B30] border-b-2 border-[#353E6B] flex items-center justify-between gap-4">
            <div className="text-sm font-semibold text-slate-100">
              Console d'intervention ·{' '}
              <span className="text-[#4ADE80]">
                {scenarioComplete ? 'Incident résolu' : currentStep?.nodeLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => switchScenario(selectedScenario)}
              className="text-xs text-slate-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recommencer</span>
            </button>
          </div>

          {!scenarioComplete && currentStep ? (
            <div className="p-4 bg-[#121528] border-b-2 border-[#2A3257]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#FBBF24] mb-1">
                    Objectif étape {stepIndex + 1}
                  </div>
                  <p className="text-sm text-slate-100 font-medium">
                    {currentStep.objective}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="px-3 py-1.5 rounded-xs bg-[#232A4A] border border-[#353E6B] text-xs text-[#FBBF24] flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{showHint ? 'Masquer indice' : 'Indice'}</span>
                </button>
              </div>
              {showHint && (
                <div className="mt-2.5 px-3 py-2 rounded-xs bg-[#FBBF24]/10 border border-[#FBBF24]/40 text-xs font-mono text-[#FDE68A]">
                  Commande attendue : {currentStep.hint}
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 bg-[#22C55E]/15 border-b-2 border-[#4ADE80]/40 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#4ADE80] shrink-0" />
                <div>
                  <div className="text-sm font-bold text-[#86EFAC]">
                    Ticket clôturé avec succès
                  </div>
                  <div className="text-xs text-slate-200">
                    Toutes les vérifications et réparations ont été validées.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextIdx =
                    (TSSR_SCENARIOS.findIndex((s) => s.id === selectedScenario.id) + 1) %
                    TSSR_SCENARIOS.length;
                  switchScenario(TSSR_SCENARIOS[nextIdx]);
                }}
                className="px-3.5 py-2 rounded-xs bg-[#4ADE80] hover:bg-[#22C55E] text-[#060710] text-xs font-bold pixel-btn flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <span>Scénario suivant</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div
            className="p-5 space-y-4 min-h-[320px] max-h-[460px] overflow-y-auto font-mono text-sm crt-scanlines"
            onClick={() => inputRef.current?.focus()}
          >
            {logs.length === 0 && (
              <div className="text-slate-400 text-xs">
                Tapez la commande correspondant à l'objectif ci-dessus puis appuyez sur Entrée.
              </div>
            )}

            {logs.map((entry, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[#4ADE80]">{entry.prompt}</span>
                  <span className="text-slate-100 font-semibold">{entry.command}</span>
                </div>
                <pre className="text-xs text-[#A7F3D0] bg-[#0F1122] p-3 rounded-xs border border-[#2A3257] overflow-x-auto leading-relaxed">
                  {entry.output.join('\n')}
                </pre>
                <div className="font-sans text-xs text-[#BAE6FD] bg-[#38BDF8]/10 border border-[#38BDF8]/30 rounded-xs px-3 py-2">
                  {entry.explanation}
                </div>
              </div>
            ))}

            {!scenarioComplete && currentStep && (
              <form onSubmit={handleSubmit} className="pt-2">
                <div className="flex items-center gap-2 bg-[#181B30] border-2 border-[#353E6B] focus-within:border-[#4ADE80] rounded-xs px-3 py-2.5">
                  <span className="text-[#38BDF8] text-xs sm:text-sm shrink-0">
                    {currentStep.prompt}
                  </span>
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => {
                      setInputValue(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Tapez votre commande..."
                    autoFocus
                    className="w-full bg-transparent text-slate-100 placeholder:text-slate-500 focus:outline-none text-sm font-mono"
                  />
                </div>
                {errorMsg && (
                  <p className="mt-2 font-sans text-xs text-[#FB7185]">{errorMsg}</p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
