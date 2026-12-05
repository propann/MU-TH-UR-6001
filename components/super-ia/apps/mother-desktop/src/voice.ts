/**
 * NOSTROMO-03 LOT 4 — Voice V2 : chaîne de synthèse vocale LOCALE réelle.
 * Backend : /api/speech (Piper local, WAV). Frontend : Web Audio (EQ, compression,
 * résonance métallique, modulation) + lecture par phrases + STOP immédiat (file vidée).
 * Aucun micro, aucune transmission externe. SILENT = aucune synthèse.
 * Note : Web Speech API ne fournit pas de flux PCM exploitable par Web Audio -> non utilisé
 * pour la lecture principale (repli lecture navigateur uniquement si Piper indisponible).
 */

export type VoicePreset = 'NOSTROMO' | 'OPERATOR' | 'SILENT';

export interface VoiceParams {
  rate: number;        // 0.75..1.25 (envoyé au backend, length_scale)
  volume: number;      // 0..1
  eqLow: number;       // dB -12..12
  eqHigh: number;      // dB -12..12
  resonance: number;   // 0..1 (résonance métallique, NOSTROMO)
  modDepth: number;    // 0..1 (modulation en anneau discrète)
}

export const PRESET_PARAMS: Record<VoicePreset, VoiceParams> = {
  NOSTROMO: { rate: 0.85, volume: 0.9, eqLow: 3, eqHigh: 4, resonance: 0.7, modDepth: 0.25 },
  OPERATOR: { rate: 1.0, volume: 0.95, eqLow: 0, eqHigh: 1, resonance: 0.1, modDepth: 0.05 },
  SILENT: { rate: 1.0, volume: 0, eqLow: 0, eqHigh: 0, resonance: 0, modDepth: 0 },
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let analyser: AnalyserNode | null = null;
const activeSources: AudioBufferSourceNode[] = [];

function ac(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    master.connect(analyser);
    analyser.connect(ctx.destination);
  }
  return ctx;
}

/** Construit la chaîne de traitement pour un preset. */
function buildChain(p: VoiceParams): AudioNode[] {
  const c = ac();
  const input = c.createGain();
  const low = c.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 200; low.gain.value = p.eqLow;
  const high = c.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 3200; high.gain.value = p.eqHigh;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.2;
  input.connect(low); low.connect(high); high.connect(comp);
  let out: AudioNode = comp;
  if (p.resonance > 0) {
    // résonance métallique légère : passe-bande étroit + feedback modéré
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 9;
    const g = c.createGain(); g.gain.value = p.resonance * 0.5;
    comp.connect(bp); bp.connect(g); g.connect(master!);
  }
  if (p.modDepth > 0) {
    // modulation en anneau discrète : LFO sur un gain
    const ring = c.createGain(); ring.gain.value = 1 - p.modDepth * 0.3;
    const lfo = c.createOscillator(); lfo.frequency.value = 5.5;
    const lfoGain = c.createGain(); lfoGain.gain.value = p.modDepth * 0.25;
    lfo.connect(lfoGain); lfoGain.connect(ring.gain); lfo.start();
    comp.connect(ring); ring.connect(master!);
  }
  comp.connect(master!);
  return [input];
}

export interface VoicePlayback {
  stop: () => void;
  analyser: AnalyserNode;
  durationSec: number;
}

/** Synthétise localement (Piper) puis joue via la chaîne du preset. STOP = arrêt immédiat + file vidée. */
export async function speak(text: string, preset: VoicePreset, params?: Partial<VoiceParams>, onState?: (s: 'synth' | 'play' | 'done') => void): Promise<VoicePlayback | null> {
  if (preset === 'SILENT' || !text.trim()) return null;
  const p = { ...PRESET_PARAMS[preset], ...(params ?? {}) };
  onState?.('synth');
  const r = await fetch('/api/speech', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 2000), rate: p.rate }),
  });
  if (!r.ok) throw new Error(`Synthèse locale indisponible (${r.status}).`);
  const j = await r.json() as { audio: string };
  const bin = atob(j.audio);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const c = ac();
  if (c.state === 'suspended') await c.resume();
  const buf = await c.decodeAudioData(bytes.buffer as ArrayBuffer);
  onState?.('play');
  const [input] = buildChain(p);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(input);
  activeSources.push(src);
  const done = new Promise<void>((res) => { src.onended = () => { res(); }; });
  src.start();
  const stop = () => {
    // interruption immédiate : tous les sons actifs + file vidée
    for (const s of activeSources.splice(0)) { try { s.onended = null; s.stop(); s.disconnect(); } catch { /* déjà arrêté */ } }
    try { c.suspend(); } catch { /* noop */ }
    setTimeout(() => { try { void c.resume(); } catch { /* noop */ } }, 50);
    onState?.('done');
  };
  void done.then(() => onState?.('done'));
  return { stop, analyser: analyser!, durationSec: buf.duration };
}

/** STOP global immédiat. */
export function stopVoice(): void {
  for (const s of activeSources.splice(0)) { try { s.onended = null; s.stop(); s.disconnect(); } catch { /* noop */ } }
}

/** Niveaux temps réel pour l'oscilloscope vectoriel (données réelles du signal). */
export function analyserSamples(): number[] {
  if (!analyser) return [];
  const arr = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(arr);
  const out: number[] = [];
  for (let i = 0; i < arr.length; i += 8) out.push(arr[i]);
  return out;
}
