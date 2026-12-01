import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from './api';

/**
 * V16 — Mother Darkroom : laboratoire argentique fonctionnel.
 * Gauche : pellicules. Centre : aperçu (négatif/positif). Droite : réglages + histogramme.
 * Bas : bande de vues. Haut : import, export, planche-contact, diptyque.
 */

interface Recipe { invert: boolean; blackPoint: number; whitePoint: number; contrast: number; density: number; gamma: number; grayscale: boolean; colorMask: boolean }
interface View { id: string; index: number; number: string; assetId: string; frame: { x: number; y: number; w: number; h: number } | null; rotation: number; recipe: Recipe; note?: string }
interface Roll { id: string; label: string; camera?: string; lens?: string; emulsion?: string; iso?: number; date?: string; developer?: string; devTimeMin?: number; devTempC?: number; format: '24x36' | '18x24'; notes?: string; views: View[] }

const Slider = ({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void }) => (
  <label style={{ display: 'block', marginBottom: 6 }}>
    <span className="muted" style={{ fontSize: 11 }}>{label} · {value}</span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%' }} />
  </label>
);

export default function DarkroomSpace() {
  const [rolls, setRolls] = useState<Roll[]>([]);
  const [roll, setRoll] = useState<Roll | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [hist, setHist] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [renderUrl, setRenderUrl] = useState('');

  const loadRolls = useCallback(() => {
    apiGet<{ rolls: Roll[] }>('/api/darkroom/rolls').then((r) => setRolls(r.rolls)).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(() => { loadRolls(); }, [loadRolls]);

  const openRoll = useCallback((id: string) => {
    apiGet<{ roll: Roll }>(`/api/darkroom/rolls/${id}`).then((r) => { setRoll(r.roll); setView(r.roll.views[0] ?? null); setError(''); }).catch((e) => setError(String(e.message || e)));
  }, []);

  const refreshView = useCallback((r: Roll | null, v: View | null) => {
    if (!r || !v) { setRenderUrl(''); setHist([]); return; }
    setRenderUrl(`/api/darkroom/rolls/${r.id}/views/${v.id}/render?maxWidth=1100&t=${Date.now()}`);
    apiGet<{ histogram: number[]; recipe: Recipe }>(`/api/darkroom/rolls/${r.id}/views/${v.id}/histogram?t=${Date.now()}`).then((h) => setHist(h.histogram)).catch(() => {});
  }, []);

  useEffect(() => { refreshView(roll, view); }, [roll, view, refreshView]);

  const patchView = async (patch: { recipe?: Partial<Recipe>; frame?: unknown; rotation?: number }) => {
    if (!roll || !view) return;
    try {
      const r = await apiPost<{ view: View }>(`/api/darkroom/rolls/${roll.id}/views/${view.id}`, patch);
      const nr = { ...roll, views: roll.views.map((v) => (v.id === r.view.id ? r.view : v)) };
      setRoll(nr); setView(r.view); refreshView(nr, r.view);
    } catch (e) { setError(String((e as Error).message || e)); }
  };

  const createRoll = async () => {
    const label = prompt('Nom de la pellicule :', `Pellicule ${new Date().toISOString().slice(0, 10)}`);
    if (!label) return;
    const format = confirm('Demi-format 18x24 (Olympus Pen) ? OK = 18x24, Annuler = 24x36') ? '18x24' : '24x36';
    const r = await apiPost<{ roll: Roll }>('/api/darkroom/rolls', { label, format });
    loadRolls(); openRoll(r.roll.id);
  };

  const importScan = async (file: File) => {
    if (!roll) { setError('Sélectionnez une pellicule d’abord.'); return; }
    setBusy(true); setError('');
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const r = await apiPost<{ view: View; frames: unknown[]; assetSha256: string }>(`/api/darkroom/rolls/${roll.id}/import`, {
        logicalPath: `darkroom/${roll.id}/${file.name}`, contentBase64: btoa(bin), grayscale: true, detectFrames: true,
      });
      const nr = await apiGet<{ roll: Roll }>(`/api/darkroom/rolls/${roll.id}`);
      setRoll(nr.roll); setView(r.view); refreshView(nr.roll, r.view);
    } catch (e) { setError(String((e as Error).message || e)); } finally { setBusy(false); }
  };

  const recipe = view?.recipe;
  const maxHist = Math.max(1, ...hist);
  return (
    <div>
      <h1>Darkroom</h1>
      <p className="muted">Laboratoire argentique — originaux immuables (Asset Store), réglages non destructifs par vue. Le masque orange couleur reste expérimental.</p>
      {error && <p className="error">Erreur réelle : {error}</p>}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {/* Bibliothèque de pellicules */}
        <div className="panel" style={{ width: 240, flexShrink: 0 }}>
          <h2>Pellicules</h2>
          <button className="primary" onClick={() => void createRoll()} style={{ marginBottom: 8 }}>+ Nouvelle pellicule</button>
          {rolls.map((r) => (
            <div key={r.id} style={{ marginBottom: 4 }}>
              <button className="linklike" onClick={() => openRoll(r.id)} style={{ fontWeight: roll?.id === r.id ? 'bold' : 'normal' }}>
                🎞 {r.label} ({r.views.length} vues · {r.format})
              </button>
            </div>
          ))}
          {!rolls.length && <p className="muted">Aucune pellicule.</p>}
          {roll && (
            <div style={{ marginTop: 10 }} className="muted" style={{ fontSize: 11 }}>
              {roll.emulsion && <div>Émulsion : {roll.emulsion} {roll.iso ? `· ISO ${roll.iso}` : ''}</div>}
              {roll.camera && <div>Appareil : {roll.camera}</div>}
              {roll.developer && <div>Révélateur : {roll.developer} {roll.devTimeMin ? `${roll.devTimeMin} min` : ''} {roll.devTempC ? `${roll.devTempC} °C` : ''}</div>}
            </div>
          )}
        </div>
        {/* Aperçu central */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row" style={{ marginBottom: 8, gap: 8 }}>
            <label className="button-like" style={{ opacity: busy ? 0.6 : 1 }}>
              Importer un scan…
              <input type="file" hidden disabled={busy || !roll} onChange={(e) => { const f = e.target.files?.[0]; if (f) void importScan(f); e.target.value = ''; }} />
            </label>
            {roll && view && (
              <>
                <a className="button-like" href={`/api/darkroom/rolls/${roll.id}/views/${view.id}/export?format=jpeg`} download>⬇ JPEG</a>
                <a className="button-like" href={`/api/darkroom/rolls/${roll.id}/views/${view.id}/export?format=png`} download>⬇ PNG</a>
                <a className="button-like" href={`/api/darkroom/rolls/${roll.id}/views/${view.id}/export?format=tiff`} download>⬇ TIFF16</a>
                <a className="button-like" href={`/api/darkroom/rolls/${roll.id}/contact-sheet`} download>Planche-contact</a>
              </>
            )}
          </div>
          <div className="panel" style={{ textAlign: 'center', minHeight: 300, background: '#0b0f0c' }}>
            {renderUrl ? <img src={renderUrl} alt="vue" style={{ maxWidth: '100%', maxHeight: '55vh' }} /> : <p className="muted">Sélectionnez une vue.</p>}
          </div>
          {/* Bande de vues */}
          {roll && (
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginTop: 8, padding: 6 }} className="panel">
              {roll.views.map((v) => (
                <button key={v.id} onClick={() => { setView(v); }} style={{ border: view?.id === v.id ? '2px solid var(--green)' : '1px solid var(--line)', background: 'none', padding: 2, cursor: 'pointer' }} title={`Vue ${v.number}`}>
                  <img src={`/api/darkroom/rolls/${roll.id}/views/${v.id}/render?maxWidth=160&t=${v.id}`} style={{ width: 110, height: 74, objectFit: 'cover', display: 'block' }} />
                  <span className="muted" style={{ fontSize: 10 }}>{v.number}</span>
                </button>
              ))}
              {!roll.views.length && <span className="muted">Aucune vue — importez un scan.</span>}
            </div>
          )}
        </div>
        {/* Réglages */}
        <div className="panel" style={{ width: 260, flexShrink: 0 }}>
          <h2>Réglages {view ? `(vue ${view.number})` : ''}</h2>
          {recipe && view && (
            <>
              <label style={{ display: 'block', marginBottom: 6 }}><input type="checkbox" checked={recipe.invert} onChange={(e) => void patchView({ recipe: { invert: e.target.checked } })} /> Inverser (négatif → positif)</label>
              <label style={{ display: 'block', marginBottom: 6 }}><input type="checkbox" checked={recipe.grayscale} onChange={(e) => void patchView({ recipe: { grayscale: e.target.checked } })} /> Noir et blanc</label>
              <label style={{ display: 'block', marginBottom: 6 }} title="Expérimental : correction du masque orange par échantillonnage de la base du film — approximation, pas un développement pro.">
                <input type="checkbox" checked={recipe.colorMask} onChange={(e) => void patchView({ recipe: { colorMask: e.target.checked } })} /> Masque orange (expérimental)
              </label>
              <Slider label="Point noir %" value={recipe.blackPoint} min={0} max={49} step={1} onChange={(n) => void patchView({ recipe: { blackPoint: n } })} />
              <Slider label="Point blanc %" value={recipe.whitePoint} min={51} max={100} step={1} onChange={(n) => void patchView({ recipe: { whitePoint: n } })} />
              <Slider label="Contraste" value={recipe.contrast} min={-100} max={100} step={1} onChange={(n) => void patchView({ recipe: { contrast: n } })} />
              <Slider label="Densité" value={recipe.density} min={-100} max={100} step={1} onChange={(n) => void patchView({ recipe: { density: n } })} />
              <Slider label="Gamma" value={recipe.gamma} min={0.2} max={3} step={0.05} onChange={(n) => void patchView({ recipe: { gamma: n } })} />
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 60, marginTop: 8 }}>
                {hist.map((h, i) => <div key={i} style={{ flex: 1, height: `${(h / maxHist) * 100}%`, background: 'var(--green)', opacity: 0.7, minHeight: 1 }} />)}
              </div>
              <p className="muted" style={{ fontSize: 10 }}>Histogramme de luminance (32 bins)</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
