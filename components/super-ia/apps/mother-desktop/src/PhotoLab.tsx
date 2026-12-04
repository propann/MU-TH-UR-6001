// V15 — Mother Photo Lab : espace photographique (3 colonnes + pellicule + barre haute).
// Import non destructif, dérivés réels via le worker (sharp), réglages non destructifs
// stockés en Photo Recipe, histogramme calculé côté client. Identité visuelle Mother.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiPost } from './api';

interface Photo {
  id: string; logicalPath: string; size: number; mime: string; sha256: string;
  tags: string[]; project?: string; metadata?: { format?: string; kind?: string; decodable?: boolean; exif?: Record<string, unknown> };
}
interface RecipeOp { op: string; [k: string]: unknown }
interface Recipe { schemaVersion: 1; name: string; version: string; ops: RecipeOp[] }

const ADJUSTMENTS: { key: string; label: string; op: string; min: number; max: number; step: number; def: number }[] = [
  { key: 'brightness', label: 'Luminosité', op: 'brightness', min: 0.2, max: 2, step: 0.05, def: 1 },
  { key: 'contrast', label: 'Contraste', op: 'contrast', min: 0.2, max: 2, step: 0.05, def: 1 },
  { key: 'saturation', label: 'Saturation', op: 'saturation', min: 0, max: 2, step: 0.05, def: 1 },
  { key: 'rotate', label: 'Rotation', op: 'rotate', min: -180, max: 180, step: 1, def: 0 },
];

export default function PhotoLabSpace() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selected, setSelected] = useState<Photo | null>(null);
  const [derivKey, setDerivKey] = useState<string>('');
  const [zoom, setZoom] = useState(1);
  const [compare, setCompare] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [rating, setRating] = useState<Record<string, number>>({});
  const [fav, setFav] = useState<Set<string>>(new Set());
  const [hist, setHist] = useState<{ r: number[]; g: number[]; b: number[] } | null>(null);
  const [adjust, setAdjust] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<Record<string, number>[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [project, setProject] = useState('');
  const [tag, setTag] = useState('');
  const [selectedMany, setSelectedMany] = useState<Set<string>>(new Set());
  const [preset, setPreset] = useState('');
  const imgRef = useRef<HTMLImageElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);

  const PRESETS: Record<string, Record<string, number>> = {
    'N&B': { brightness: 1, contrast: 1.3, saturation: 0, rotate: 0 },
    'Chaud': { brightness: 1.05, contrast: 1.05, saturation: 1.15, rotate: 0 },
    'Froid': { brightness: 1, contrast: 1.05, saturation: 0.9, rotate: 0 },
    'Vif': { brightness: 1.02, contrast: 1.2, saturation: 1.4, rotate: 0 },
  };

  const load = useCallback(() => {
    const q = new URLSearchParams();
    if (project) q.set('project', project);
    if (tag) q.set('tag', tag);
    apiGet<{ photos: Photo[] }>(`/api/photos${q.size ? '?' + q : ''}`).then((r) => setPhotos(r.photos)).catch((e) => setError(String(e.message || e)));
  }, [project, tag]);
  useEffect(() => { load(); }, [load]);

  const open = useCallback((p: Photo) => {
    setSelected(p); setDerivKey(''); setZoom(1); setHist(null);
    setAdjust({}); setHistory([]); setError('');
    apiGet<{ recipe?: Recipe }>(`/api/photos/${p.id}/recipe`).then((r) => {
      const ops = r.recipe?.ops ?? [];
      const a: Record<string, number> = {};
      for (const o of ops) if (ADJUSTMENTS.some((x) => x.op === o.op) && typeof (o as Record<string, unknown>).factor === 'number') a.brightness = (o as unknown as { factor: number }).factor;
      for (const o of ops) if (o.op === 'rotate' && typeof (o as Record<string, unknown>).degrees === 'number') a.rotate = (o as unknown as { degrees: number }).degrees;
      setAdjust(a);
    }).catch(() => {});
    // histogramme calculé depuis l'image affichée (canvas local, aucun envoi)
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0, 64, 64);
      const d = ctx.getImageData(0, 0, 64, 64).data;
      const bins = { r: new Array(32).fill(0), g: new Array(32).fill(0), b: new Array(32).fill(0) };
      for (let i = 0; i < d.length; i += 4) { bins.r[d[i] >> 3]++; bins.g[d[i + 1] >> 3]++; bins.b[d[i + 2] >> 3]++; }
      setHist(bins);
    };
    img.src = `/api/assets/${p.id}/content`;
  }, []);

  // Aperçu avec réglages : job image-export réel côté serveur (dérivé, original intact)
  const preview = useCallback(async () => {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      const ops: RecipeOp[] = [];
      for (const a of ADJUSTMENTS) {
        const v = adjust[a.key] ?? a.def;
        if (a.key === 'rotate') { if (v !== 0) ops.push({ op: 'rotate', degrees: v }); }
        else if (v !== a.def) ops.push({ op: a.op, factor: v });
      }
      const recipe: Recipe = { schemaVersion: 1, name: 'image-export', version: '1.0.0', ops: [...ops, { op: 'resize', width: 1600, fit: 'inside' }, { op: 'export', format: 'jpeg', quality: 85 }] };
      const res = await apiPost<{ status: string; derivativeKey?: string; error?: string }>(`/api/photos/${selected.id}/job`, { type: 'image-export', recipe });
      if (res.status !== 'done') throw new Error(res.error ?? 'job échoué');
      setDerivKey(res.derivativeKey ?? '');
    } catch (e) { setError(String((e as Error).message || e)); } finally { setBusy(false); }
  }, [selected, adjust]);

  // Sauvegarde de la recette (non destructive, versionnée côté serveur)
  const saveRecipe = useCallback(async () => {
    if (!selected) return;
    setHistory((h) => [...h, { ...adjust }]);
    const ops: RecipeOp[] = [];
    for (const a of ADJUSTMENTS) {
      const v = adjust[a.key] ?? a.def;
      if (a.key === 'rotate') { if (v !== 0) ops.push({ op: 'rotate', degrees: v }); }
      else if (v !== a.def) ops.push({ op: a.op, factor: v });
    }
    const recipe: Recipe = { schemaVersion: 1, name: 'ajustements', version: '1.0.0', ops };
    try { await apiPost(`/api/photos/${selected.id}/recipe`, { recipe }); } catch (e) { setError(String((e as Error).message || e)); }
  }, [selected, adjust]);

  const undo = () => { setHistory((h) => { const prev = h[h.length - 1] ?? {}; setAdjust(prev); return h.slice(0, -1); }); };
  const reset = () => { setHistory((h) => [...h, { ...adjust }]); setAdjust({}); };
  const applyPreset = (name: string) => { const p = PRESETS[name]; if (p) { setHistory((h) => [...h, { ...adjust }]); setAdjust(p); } };
  // Copie des réglages vers la sélection multiple + export par lot (dérivés réels)
  const applyToMany = async () => {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      const ops: RecipeOp[] = [];
      for (const a of ADJUSTMENTS) { const v = adjust[a.key] ?? a.def; if (a.key === 'rotate') { if (v !== 0) ops.push({ op: 'rotate', degrees: v }); } else if (v !== a.def) ops.push({ op: a.op, factor: v }); }
      const recipe: Recipe = { schemaVersion: 1, name: 'image-export', version: '1.0.0', ops: [...ops, { op: 'resize', width: 1600, fit: 'inside' }, { op: 'export', format: 'jpeg', quality: 85 }] };
      const ids = selectedMany.size ? [...selectedMany] : photos.map((p) => p.id);
      let done = 0;
      for (const id of ids) { const r = await apiPost<{ status: string }>(`/api/photos/${id}/job`, { type: 'image-export', recipe }); if (r.status === 'done') done++; }
      setError('');
      setBusy(false);
      window.alert(`${done}/${ids.length} export(s) effectué(s) (dérivés, originaux intacts).`);
    } catch (e) { setError(String((e as Error).message || e)); setBusy(false); }
  };

  const importFiles = async (files: FileList) => {
    setBusy(true); setError('');
    try {
      const list = [...files];
      const payload = { project: project || undefined, files: [] as { logicalPath: string; contentBase64: string }[] };
      for (const f of list) {
        const buf = await f.arrayBuffer();
        let bin = ''; const bytes = new Uint8Array(buf);
        for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
        payload.files.push({ logicalPath: `photos/${project || 'inbox'}/${f.name}`, contentBase64: btoa(bin) });
      }
      await apiPost('/api/photos/import/batch', payload);
      load();
    } catch (e) { setError(String((e as Error).message || e)); } finally { setBusy(false); }
  };

  // Navigation clavier : ← → entre photos, + / - zoom, f favori, échap quitte plein écran
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected) return;
      const i = photos.findIndex((p) => p.id === selected.id);
      if (e.key === 'ArrowRight' && i >= 0 && i < photos.length - 1) open(photos[i + 1]);
      if (e.key === 'ArrowLeft' && i > 0) open(photos[i - 1]);
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(8, z * 1.25));
      if (e.key === '-') setZoom((z) => Math.max(0.1, z / 1.25));
      if (e.key === 'f') setFav((s) => { const n = new Set(s); n.has(selected.id) ? n.delete(selected.id) : n.add(selected.id); return n; });
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, photos, open]);

  const src = selected ? (derivKey ? `/api/photos/${selected.id}/derivatives/${derivKey.split('/')[1]}` : `/api/assets/${selected.id}/content`) : '';
  const exif = selected?.metadata?.exif ?? {};

  return (
    <div className="photo-lab" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Barre supérieure */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 8px', borderBottom: '1px solid var(--border)' }}>
        <strong>Photo Lab</strong>
        <label className="button-like" style={{ opacity: busy ? 0.6 : 1 }}>
          Importer…
          <input type="file" multiple accept="image/*,.cr2,.orf,.dng,.tif,.tiff,.jpg,.jpeg,.png,.webp" hidden disabled={busy}
            onChange={(e) => { if (e.target.files?.length) void importFiles(e.target.files); e.target.value = ''; }} />
        </label>
        <button disabled={!selected || busy} onClick={() => void preview()}>Aperçu réglages</button>
        <button disabled={!selected} onClick={() => setCompare((c) => !c)}>Comparaison {compare ? 'ON' : 'OFF'}</button>
        <button disabled={!selected || !derivKey} onClick={() => { if (selected && derivKey) window.open(`/api/photos/${selected.id}/derivatives/${derivKey.split('/')[1]}`, '_blank'); }}>Exporter</button>
        <button disabled={!selected} onClick={() => setFullscreen((f) => !f)}>{fullscreen ? 'Quitter plein écran' : 'Plein écran'}</button>
        <span className="muted">{photos.length} photo(s)</span>
        {error && <span className="error">{error}</span>}
      </div>
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* Colonne gauche : projets / filtres */}
        <div style={{ width: 200, borderRight: '1px solid var(--border)', padding: 8, overflowY: 'auto' }}>
          <div className="muted" style={{ marginBottom: 6 }}>Filtres</div>
          <input placeholder="Projet…" value={project} onChange={(e) => setProject(e.target.value)} style={{ width: '100%', marginBottom: 6 }} />
          <input placeholder="Tag…" value={tag} onChange={(e) => setTag(e.target.value)} style={{ width: '100%', marginBottom: 6 }} />
          <button onClick={load}>Appliquer</button>
          <div className="muted" style={{ margin: '10px 0 6px' }}>Formate : {selected?.metadata?.format ?? '—'} {selected?.metadata?.kind === 'raw' && '(RAW — décodage LibRaw non disponible)'}</div>
        </div>
        {/* Zone centrale */}
        <div ref={centerRef} style={{ flex: 1, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0c0a', position: 'relative' }}
          onWheel={(e) => { e.preventDefault(); setZoom((z) => Math.min(8, Math.max(0.1, z * (e.deltaY < 0 ? 1.1 : 0.9)))); }}>
          {selected ? (
            <div style={{ display: 'flex', gap: 8 }}>
              {compare && <img src={`/api/assets/${selected.id}/content`} style={{ maxHeight: '80vh', transform: `scale(${zoom})`, transformOrigin: 'center' }} alt="original" />}
              <img ref={imgRef} src={src} style={{ maxHeight: '80vh', maxWidth: '80%', transform: `scale(${zoom})`, transformOrigin: 'center' }} alt={selected.logicalPath} />
            </div>
          ) : <span className="muted">Sélectionnez une photo dans la pellicule.</span>}
        </div>
        {/* Colonne droite : histogramme + réglages */}
        <div style={{ width: 240, borderLeft: '1px solid var(--border)', padding: 8, overflowY: 'auto' }}>
          <div className="muted" style={{ marginBottom: 6 }}>Histogramme</div>
          {hist ? (
            <svg width="100%" height="60" viewBox="0 0 224 60" preserveAspectRatio="none">
              {[hist.r, hist.g, hist.b].map((ch, ci) => ch.map((v, i) => {
                const max = Math.max(...ch);
                const h = max ? (v / max) * 58 : 0;
                const colors = ['#f66', '#6f6', '#66f'];
                return <rect key={`${ci}-${i}`} x={i * 7} y={60 - h} width="6" height={h} fill={colors[ci]} opacity={0.7} />;
              }))}
            </svg>
          ) : <span className="muted">—</span>}
          <div className="muted" style={{ margin: '10px 0 6px' }}>Réglages (non destructifs)</div>
          {ADJUSTMENTS.map((a) => (
            <label key={a.key} style={{ display: 'block', marginBottom: 6 }}>
              <span className="muted">{a.label} ({(adjust[a.key] ?? a.def).toFixed(2)})</span>
              <input type="range" min={a.min} max={a.max} step={a.step} style={{ width: '100%' }}
                value={adjust[a.key] ?? a.def} onChange={(e) => setAdjust((s) => ({ ...s, [a.key]: Number(e.target.value) }))} />
            </label>
          ))}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button onClick={() => void saveRecipe()}>Enregistrer recette</button>
            <button onClick={undo} disabled={!history.length}>Annuler</button>
            <button onClick={reset}>Réinitialiser</button>
          </div>
          <div className="muted" style={{ margin: '8px 0 4px' }}>Presets</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {Object.keys(PRESETS).map((p) => <button key={p} onClick={() => applyPreset(p)}>{p}</button>)}
          </div>
          <div style={{ marginTop: 8 }}>
            <button disabled={busy} onClick={() => void applyToMany()}>Appliquer à la sélection / tout exporter ({selectedMany.size || photos.length})</button>
          </div>
          <div className="muted" style={{ margin: '10px 0 6px' }}>EXIF</div>
          {Object.keys(exif).length ? (
            <dl style={{ fontSize: 12 }}>
              {Object.entries(exif).filter(([k]) => k !== 'hasIccProfile').map(([k, v]) => <div key={k}><dt className="muted">{k}</dt><dd>{String(v)}</dd></div>)}
            </dl>
          ) : <span className="muted">—</span>}
          <div style={{ marginTop: 8 }}>
            <button onClick={() => selected && setRating((r) => ({ ...r, [selected.id]: ((r[selected.id] ?? 0) % 5) + 1 }))}>Note : {selected ? (rating[selected.id] ?? 0) : 0}★</button>
            <button onClick={() => selected && setFav((s) => { const n = new Set(s); n.has(selected.id) ? n.delete(selected.id) : n.add(selected.id); return n; })} style={{ marginLeft: 6 }}>{selected && fav.has(selected.id) ? '★ Favori' : '☆ Favori'}</button>
          </div>
        </div>
      </div>
      {/* Pellicule */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: 6, borderTop: '1px solid var(--border)' }}>
        {photos.map((p) => (
          <div key={p.id} onClick={(e) => { if (e.shiftKey) { setSelectedMany((s) => { const n = new Set(s); n.has(p.id) ? n.delete(p.id) : n.add(p.id); return n; }); } else open(p); }} style={{ cursor: 'pointer', border: selected?.id === p.id ? '2px solid var(--accent)' : selectedMany.has(p.id) ? '2px dashed var(--accent)' : '1px solid var(--border)', flex: '0 0 auto' }}>
            <div style={{ width: 96, height: 64, background: '#141614', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9aa' }}>
              {rating[p.id] ? '★'.repeat(rating[p.id]) : ''} {fav.has(p.id) ? '☆' : ''} {p.metadata?.format ?? '?'}
            </div>
            <div className="muted" style={{ fontSize: 10, maxWidth: 96, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.logicalPath}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
