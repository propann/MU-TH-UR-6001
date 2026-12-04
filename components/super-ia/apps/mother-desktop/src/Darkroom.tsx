import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiPatch, apiPost } from './api';

/**
 * V16 — Mother Darkroom : atelier de développement non destructif.
 * Photo au centre (surface max, zoom molette, panoramique glisser), réglages à droite
 * (curseurs + valeurs numériques), pellicule compacte en bas, comparaison avant/après.
 * Annuler = historique local des recettes ; Réinitialiser = recette par défaut.
 */

interface Recipe { invert: boolean; blackPoint: number; whitePoint: number; contrast: number; density: number; gamma: number; grayscale: boolean; colorMask: boolean }
interface View { id: string; index: number; number: string; assetId: string; frame: { x: number; y: number; w: number; h: number } | null; rotation: number; recipe: Recipe; note?: string }
interface Roll { id: string; label: string; camera?: string; lens?: string; emulsion?: string; iso?: number; date?: string; developer?: string; devTimeMin?: number; devTempC?: number; format: '24x36' | '18x24'; notes?: string; views: View[] }

const defaultRecipe = (grayscale: boolean): Recipe => ({ invert: true, blackPoint: 2, whitePoint: 98, contrast: 0, density: 0, gamma: 1, grayscale, colorMask: false });

const Slider = ({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void }) => (
  <div className="dr-slider">
    <span className="muted">{label}</span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    <input className="dr-num" type="number" min={min} max={max} step={step} value={value} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n))); }} />
  </div>
);

export default function DarkroomSpace() {
  const [rolls, setRolls] = useState<Roll[]>([]);
  const [roll, setRoll] = useState<Roll | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [hist, setHist] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState<null | { x: number; y: number; px: number; py: number }>(null);
  const history = useRef<Recipe[]>([]);
  const stage = useRef<HTMLDivElement | null>(null);

  const loadRolls = useCallback(() => {
    apiGet<{ rolls: Roll[] }>('/api/darkroom/rolls').then((r) => setRolls(r.rolls)).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(() => { loadRolls(); }, [loadRolls]);

  const openRoll = useCallback((id: string) => {
    apiGet<{ roll: Roll }>(`/api/darkroom/rolls/${id}`).then((r) => { setRoll(r.roll); setView(r.roll.views[0] ?? null); setZoom(1); setPan({ x: 0, y: 0 }); history.current = []; setError(''); }).catch((e) => setError(String(e.message || e)));
  }, []);

  const refreshHist = useCallback(() => {
    if (!roll || !view) { setHist([]); return; }
    apiGet<{ histogram: number[] }>(`/api/darkroom/rolls/${roll.id}/views/${view.id}/histogram?t=${Date.now()}`).then((h) => setHist(h.histogram)).catch(() => {});
  }, [roll, view]);
  useEffect(() => { refreshHist(); }, [refreshHist]);

  const patchView = useCallback(async (patch: { recipe?: Partial<Recipe>; frame?: unknown; rotation?: number }) => {
    if (!roll || !view) return;
    if (patch.recipe) history.current.push(view.recipe);
    try {
      const r = await apiPatch<{ view: View }>(`/api/darkroom/rolls/${roll.id}/views/${view.id}`, patch);
      const nr = { ...roll, views: roll.views.map((v) => (v.id === r.view.id ? r.view : v)) };
      setRoll(nr); setView(r.view); refreshHist();
    } catch (e) { setError(String((e as Error).message || e)); }
  }, [roll, view, refreshHist]);

  const undo = () => {
    const prev = history.current.pop();
    if (prev && roll && view) void patchView({ recipe: prev });
  };
  const reset = () => { if (view) void patchView({ recipe: defaultRecipe(view.recipe.grayscale) }); };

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
      const bytes = new Uint8Array(await file.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const r = await apiPost<{ view: View }>(`/api/darkroom/rolls/${roll.id}/import`, {
        logicalPath: `darkroom/${roll.id}/${file.name}`, contentBase64: btoa(bin), grayscale: true, detectFrames: true,
      });
      const nr = await apiGet<{ roll: Roll }>(`/api/darkroom/rolls/${roll.id}`);
      setRoll(nr.roll); setView(r.view); history.current = [];
    } catch (e) { setError(String((e as Error).message || e)); } finally { setBusy(false); }
  };

  // zoom molette + panoramique glisser sur la photo
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.min(8, Math.max(0.2, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))));
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return;
    setDrag({ x: e.clientX, y: e.clientY, px: pan.x, py: pan.y });
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    setPan({ x: drag.px + (e.clientX - drag.x), y: drag.py + (e.clientY - drag.y) });
  };

  const recipe = view?.recipe;
  const maxHist = Math.max(1, ...hist);
  const renderUrl = roll && view ? `/api/darkroom/rolls/${roll.id}/views/${view.id}/render?maxWidth=1400&t=${view.recipe ? JSON.stringify(view.recipe) : ''}` : '';
  const beforeUrl = roll && view ? `/api/darkroom/rolls/${roll.id}/views/${view.id}/render?maxWidth=1400&invert=0&t=${JSON.stringify(view.recipe)}` : '';

  return (
    <div className="dr-root">
      <div className="dr-topbar">
        <select className="dr-select" value={roll?.id ?? ''} onChange={(e) => e.target.value && openRoll(e.target.value)}>
          <option value="">— Pellicule —</option>
          {rolls.map((r) => <option key={r.id} value={r.id}>{r.label} ({r.views.length} vues)</option>)}
        </select>
        <button className="primary" onClick={() => void createRoll()}>+ Pellicule</button>
        <label className={`button-like${busy || !roll ? ' disabled' : ''}`}>
          Importer un scan…
          <input type="file" hidden disabled={busy || !roll} onChange={(e) => { const f = e.target.files?.[0]; if (f) void importScan(f); e.target.value = ''; }} />
        </label>
        <span className="dr-sep" />
        <button onClick={undo} disabled={!history.current.length} title="Annuler le dernier réglage">↶ Annuler</button>
        <button onClick={reset} disabled={!view} title="Recette par défaut">⟲ Réinitialiser</button>
        <label className="dr-check"><input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} disabled={!view} /> Comparer avant/après</label>
        <span className="dr-sep" />
        {roll && view && (
          <>
            <a className="button-like" href={`/api/darkroom/rolls/${roll.id}/views/${view.id}/export?format=jpeg`} download>⬇ JPEG</a>
            <a className="button-like" href={`/api/darkroom/rolls/${roll.id}/views/${view.id}/export?format=png`} download>⬇ PNG</a>
            <a className="button-like" href={`/api/darkroom/rolls/${roll.id}/views/${view.id}/export?format=tiff`} download>⬇ TIFF16</a>
            <a className="button-like" href={`/api/darkroom/rolls/${roll.id}/contact-sheet`} download>Planche-contact</a>
          </>
        )}
        <span className="dr-spacer" />
        {view && (
          <span className="dr-zoom">
            <button onClick={() => setZoom((z) => Math.max(0.2, z / 1.3))}>−</button>
            <span className="muted">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom((z) => Math.min(8, z * 1.3))}>+</button>
            <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>Ajuster</button>
          </span>
        )}
      </div>
      {error && <p className="error">Erreur : {error}</p>}
      <div className="dr-main">
        <div className="dr-stage" ref={stage} onWheel={onWheel}>
          {!view && <p className="muted">Sélectionnez une pellicule puis une vue.</p>}
          {view && compare && (
            <div className="dr-compare">
              <figure><img src={beforeUrl} alt="avant" /><figcaption className="muted">Avant (négatif)</figcaption></figure>
              <figure><img src={renderUrl} alt="après" /><figcaption className="muted">Après (développé)</figcaption></figure>
            </div>
          )}
          {view && !compare && (
            <div className="dr-canvas" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => setDrag(null)}>
              <img src={renderUrl} alt={`vue ${view.number}`} draggable={false} />
            </div>
          )}
        </div>
        <div className="dr-side">
          {roll && (
            <div className="dr-rollinfo muted">
              {roll.emulsion && <div>Émulsion {roll.emulsion}{roll.iso ? ` · ISO ${roll.iso}` : ''}</div>}
              {roll.camera && <div>{roll.camera}</div>}
              {roll.developer && <div>{roll.developer} {roll.devTimeMin ? `${roll.devTimeMin} min` : ''} {roll.devTempC ? `${roll.devTempC} °C` : ''}</div>}
            </div>
          )}
          <h2>Réglages {view ? `· vue ${view.number}` : ''}</h2>
          {recipe && view && (
            <>
              <div className="dr-hist" title="Histogramme de luminance">
                {hist.map((h, i) => <div key={i} style={{ height: `${(h / maxHist) * 100}%` }} />)}
              </div>
              <label className="dr-check"><input type="checkbox" checked={recipe.invert} onChange={(e) => void patchView({ recipe: { invert: e.target.checked } })} /> Inverser (négatif → positif)</label>
              <label className="dr-check"><input type="checkbox" checked={recipe.grayscale} onChange={(e) => void patchView({ recipe: { grayscale: e.target.checked } })} /> Noir et blanc</label>
              <label className="dr-check" title="Expérimental : approximation par canaux, pas un développement pro.">
                <input type="checkbox" checked={recipe.colorMask} onChange={(e) => void patchView({ recipe: { colorMask: e.target.checked } })} /> Masque orange (expérimental)
              </label>
              <Slider label="Point noir %" value={recipe.blackPoint} min={0} max={49} step={1} onChange={(n) => void patchView({ recipe: { blackPoint: n } })} />
              <Slider label="Point blanc %" value={recipe.whitePoint} min={51} max={100} step={1} onChange={(n) => void patchView({ recipe: { whitePoint: n } })} />
              <Slider label="Contraste" value={recipe.contrast} min={-100} max={100} step={1} onChange={(n) => void patchView({ recipe: { contrast: n } })} />
              <Slider label="Densité" value={recipe.density} min={-100} max={100} step={1} onChange={(n) => void patchView({ recipe: { density: n } })} />
              <Slider label="Gamma" value={recipe.gamma} min={0.2} max={3} step={0.05} onChange={(n) => void patchView({ recipe: { gamma: n } })} />
            </>
          )}
        </div>
      </div>
      {roll && (
        <div className="dr-filmstrip">
          {roll.views.map((v) => (
            <button key={v.id} className={`dr-frame${view?.id === v.id ? ' active' : ''}`} onClick={() => { setView(v); setZoom(1); setPan({ x: 0, y: 0 }); }} title={`Vue ${v.number}`}>
              <img src={`/api/darkroom/rolls/${roll.id}/views/${v.id}/render?maxWidth=120&t=${v.id}`} alt={`vue ${v.number}`} />
              <span>{v.number}</span>
            </button>
          ))}
          {!roll.views.length && <span className="muted">Aucune vue — importez un scan.</span>}
        </div>
      )}
    </div>
  );
}
