// Déclarations minimales et typées des modules @strudel (packages sans .d.ts natifs),
// limitées aux fonctions de confiance utilisées par strudelEngine.ts.
declare module '@strudel/core' {
  export function evalScope(...scopes: unknown[]): Promise<void>;
  export const controls: Record<string, unknown>;
  export interface ReplOptions {
    defaultOutput: (hap: unknown, deadline: number, hapDuration: number) => unknown;
    getTime: () => number;
    transpiler: unknown;
    onEvalError?: (e: Error) => void;
    onUpdateState?: (s: { error?: Error }) => void;
  }
  export interface ReplEngine {
    evaluate: (code: string) => Promise<unknown>;
    stop: () => void;
  }
  export function repl(opts: ReplOptions): ReplEngine;
}
declare module '@strudel/mini' { const mini: Record<string, unknown>; export = mini; }
declare module '@strudel/tonal' { const tonal: Record<string, unknown>; export = tonal; }
declare module '@strudel/webaudio' {
  export function getAudioContext(): AudioContext;
  export function webaudioOutput(hap: unknown, deadline: number, hapDuration: number): unknown;
  export function registerSynthSounds(): Promise<void>;
}
declare module '@strudel/transpiler' { export const transpiler: unknown; }
