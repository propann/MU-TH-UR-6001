import { useEffect, useRef, useState } from 'react';
import { apiGet } from './api';
import { PRESET_PARAMS, analyserSamples, speak, stopVoice, type VoiceParams, type VoicePreset } from './voice';
import { Scope, StatusDot } from './vector/Nostromo';

/**
 * NOSTROMO-03 LOT 4 — VoiceLab : espace de préécoute de la voix locale.
 * 3 presets (NOSTROMO / OPERATOR / SILENT), réglages, aperçu temps réel (Scope vectoriel
 * synchronisé sur l'analyseur audio réel), STOP immédiat. Aucune transmission externe.
 */

export default function VoiceLab({ onPresetChange }: { onPresetChange?: (p: VoicePreset) => void }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [preset, setPreset] = useState<VoicePreset>((localStorage.getItem('mother-voice-preset') as VoicePreset) || 'NOSTROMO');
  const [params, setParams] = useState<VoiceParams>(PRESET_PARAMS[preset]);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const [samples, setSamples] = useState<number[]>([]);
  const raf = useRef<number>(0);

  useEffect(() => {
    apiGet<{ available: boolean; message?: string }>('/api/speech/status').then((s) => setAvailable(s.available)).catch(() => setAvailable(false));
  }, []);

  useEffect(() => {
    if (!playing) { setSamples([]); return; }
    const tick = () => { setSamples(analyserSamples()); raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing]);

  const choose = (p: VoicePreset) => {
    setPreset(p);
    setParams(PRESET_PARAMS[p]);
    localStorage.setItem('mother-voice-preset', p);
    onPresetChange?.(p);
  };

  const preview = async () => {
    setError('');
    if (preset === 'SILENT') return;
    setPlaying(true);
    try {
      const pb = await speak('Liaison équipage établie. Tous les systèmes sont nominaux. Bonjour Azoth.', preset, params, () => setPlaying(false));
      if (!pb) setPlaying(false);
    } catch (e) { setError(String((e as Error).message || e)); setPlaying(false); }
  };

  const stop = () => { stopVoice(); setPlaying(false); };

  const slider = (label: string, key: keyof VoiceParams, min: number, max: number, step: number) => (
    <label style={{ display: 'block', fontSize: 11 }} className="muted">{label} · {params[key]}
      <input type="range" min={min} max={max} step={step} value={params[key] as number}
        onChange={(e) => setParams({ ...params, [key]: Number(e.target.value) })} style={{ width: '100%' }} />
    </label>
  );

  return (
    <div className="panel" style={{ maxWidth: 560 }}>
      <h2>Voix de Mother {available === null ? '' : available ? <StatusDot state="nominal" label="PIPER LOCAL OK" /> : <StatusDot state="warning" label="PIPER INDISPONIBLE" />}</h2>
      <p className="muted" style={{ fontSize: 11 }}>Synthèse 100 % locale (Piper, voix fr_FR-siwis-medium). Aucun micro, aucune transmission externe. Web Speech non utilisé pour la lecture (pas de flux PCM exploitable) — repli navigateur uniquement.</p>
      <div className="row" style={{ gap: 6, margin: '8px 0' }}>
        {(['NOSTROMO', 'OPERATOR', 'SILENT'] as VoicePreset[]).map((p) => (
          <button key={p} className={preset === p ? 'primary' : ''} onClick={() => choose(p)}>{p}</button>
        ))}
      </div>
      {preset !== 'SILENT' && available && (
        <>
          {slider('Débit', 'rate', 0.75, 1.25, 0.05)}
          {slider('Volume', 'volume', 0, 1, 0.05)}
          {slider('Graves (EQ)', 'eqLow', -12, 12, 1)}
          {slider('Aigus (EQ)', 'eqHigh', -12, 12, 1)}
          {slider('Résonance métallique', 'resonance', 0, 1, 0.05)}
          {slider('Modulation', 'modDepth', 0, 1, 0.05)}
        </>
      )}
      <div className="row" style={{ gap: 6, margin: '8px 0', alignItems: 'center' }}>
        <button className="primary" onClick={() => void preview()} disabled={!available || playing}>▶ Préécouter</button>
        <button onClick={stop} disabled={!playing}>■ STOP</button>
        {playing && <Scope samples={samples} width={180} height={36} />}
        {error && <span className="error">{error}</span>}
      </div>
      <p className="muted" style={{ fontSize: 10 }}>Le bouton STOP interrompt immédiatement la lecture et vide la file. L'oscilloscope affiche le signal audio réel (analyseur Web Audio).</p>
    </div>
  );
}
