// V15+ — Mother Photo Lab : espace photographique.
// LOT 2/3 (FINAL RELEASE 01) : note/favori persistés via tags (contrat Asset Store),
// disponibilité RAW dynamique, grille de miniatures en surface principale + visionneuse.
// Import non destructif, dérivés réels via worker (sharp), réglages non destructifs en recettes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiPost } from './api';
import ImgThumb from './ImgThumb';

interface Photo {
  id: string; logicalPath: string; size: number; mime: string; sha256: string;
  tags: string[]; project?: string; createdAt?: string;
  metadata?: { format?: string; kind?: string; decodable?: boolean; exif?: Record<string, unknown> };
}
interface RecipeOp { op: string; [k: string]: unknown }
interface Recipe { schemaVersion: 1; name: string; version: string; ops: RecipeOp[] }

const ADJUSTMENTS: { key: string; label: string; op: string; min: number; max: number; step: number; def: number }[] = [
  { key: 'brightness', label: 'Luminosité', op: 'brightness', min: 0.2, max: 2, step: 0.05, def: 1 },
  { key: 'contrast', label: 'Contraste', op: 'contrast', min: 0.2, max: 2, step: 0.05, def: 1 },
  { key: 'saturation', label: 'Saturation', op: 'saturation', min: 0, max: 2, step: 0.05, def: 1 },
  { key: 'rotate', label: 'Rotation', op: 'rotate', min: -180, max: 180, step: 1, def: 0 },
];

const ratingOf = (p: Photo) => Number((p.tags.find((t) => /^note-[1-5]$/.test(t)) ?? '').slice(5)) || 0;
const favOf = (p: Photo) => p.tags.includes('fav');

export default function PhotoLabSpace({ onOpenDarkroom }: { onOpenDarkroom?: () => void }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selected, setSelected] = useState<Photo | null>(null);
  const [derivKey, setDerivKey] = useState<string>('');
  const [zoom, setZoom] = useState(1);
  const [compare, setCompare] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [rawAvailable, setRawAvailable] = useState<boolean | null>(null);
  const [hist, setHist] = useState<{ r: number[]; g: number[]; b: number[] } | null>(null);
  const [adjust, setAdjust] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<Record<string, number>[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [project, setProject] = useState('');
  const [tag, setTag] = useState('');
  const [selectedMany, setSelectedMany] = useState<Set<string>>(new Set());
  const imgRef = useRef<HTMLImageElement>(null);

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
    apiGet<{ jobTypes: Record<string, { available: boolean }> }>('/api/photos/health')
      .then((h) => setRawAvailable(!!h.jobTypes['raw-develop']?.available)).catch(() => setRawAvailable(null));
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
      setBusy(false);
      window.alert(`${done}/${ids.length} export(s) effectué(s) (dérivés, originaux intacts).`);
    } catch (e) { setError(String((e as Error).message || e)); setBusy(false); }
  };

  // Note / favori persistés via les tags du contrat Asset Store (note-N, fav).
  const toggleMark = useCallback(async (p: Photo, kind: 'note' | 'fav') => {
    const tags = [...p.tags.filter((t) => t !== 'fav' && !/^note-[1-5]$/.test(t))];
    if (kind === 'fav') { if (!favOf(p)) tags.push('fav'); }
    else { const n = (ratingOf(p) % 5) + 1; tags.push(`note-${n}`); }
    try {
      await apiPost(`/api/assets/${p.id}/metadata`, { tags });
      if (selected?.id === p.id) setSelected({ ...p, tags });
      await load();
    } catch (e) { setError(String((e as Error).message || e)); }
  }, [selected, load]);

  // LOT 4 — liaison Darkroom via le contrat existant : la photo (original Asset Store,
  // immuable SHA256) est importée dans une pellicule ; la dédup fait réutiliser le même original.
  const sendToDarkroom = useCallback(async () => {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      let rolls = await apiGet<{ rolls: { id: string }[] }>('/api/darkroom/rolls').then((r) => r.rolls ?? []).catch(() => [] as { id: string }[]);
      let rollId = rolls[0]?.id;
      if (!rollId) {
        const created = await apiPost<{ roll: { id: string } }>('/api/darkroom/rolls', { name: 'Recette', format: '24x36' });
        rollId = created.roll.id;
      }
      const buf = await fetch(`/api/assets/${selected.id}/content`).then((r) => r.arrayBuffer());
      let bin = ''; const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      await apiPost(`/api/darkroom/rolls/${rollId}/import`, { logicalPath: selected.logicalPath, contentBase64: btoa(bin), grayscale: true });
      onOpenDarkroom?.();
    } catch (e) { setError(String((e as Error).message || e)); } finally { setBusy(false); }
  }, [selected, onOpenDarkroom]);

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected || !fullscreen) return;
      const i = photos.findIndex((p) => p.id === selected.id);
      if (e.key === 'ArrowRight' && i >= 0 && i < photos.length - 1) open(photos[i + 1]);
      if (e.key === 'ArrowLeft' && i > 0) open(photos[i - 1]);
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(8, z * 1.25));
      if (e.key === '-') setZoom((z) => Math.max(0.1, z / 1.25));
      if (e.key === 'f') void toggleMark(selected, 'fav');
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, photos, open, fullscreen, toggleMark]);

  const src = selected ? (derivKey ? `/api/photos/${selected.id}/derivatives/${derivKey.split('/')[1]}` : `/api/assets/${selected.id}/content`) : '';
  const exif = selected?.metadata?.exif ?? {};
  const isRaster = selected?.metadata?.kind !== 'raw';

  return (
    <div className="photo-lab" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Barre supérieure compacte */}
      <div className="photo-topbar">
        <strong>Photo Lab</strong>
        <label className="button-like" style={{ opacity: busy ? 0.6 : 1 }}>
          Importer…
          <input type="file" multiple accept="image/*,.cr2,.orf,.dng,.tif,.tiff,.jpg,.jpeg,.png,.webp" hidden disabled={busy}
            onChange={(e) => { if (e.target.files?.length) void importFiles(e.target.files); e.target.value = ''; }} />
        </label>
        <span className="muted">{photos.length} photo(s){selectedMany.size ? ` — ${selectedMany.size} sélectionnée(s)` : ''}</span>
        {error && <span className="error">{error}</span>}
      </div>
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* Colonne gauche : filtres compacts */}
        <div className="photo-filters">
          <div className="muted" style={{ marginBottom: 6 }}>Filtres</div>
          <input placeholder="Projet…" value={project} onChange={(e) => setProject(e.target.value)} />
          <input placeholder="Tag…" value={tag} onChange={(e) => setTag(e.target.value)} />
          <button onClick={load}>Appliquer</button>
          {selected && (
            <>
              <div className="muted" style={{ margin: '10px 0 6px' }}>Format : {selected.metadata?.format ?? '—'}
                {selected.metadata?.kind === 'raw' && <span> (RAW{rawAvailable === false ? ' — décodage indisponible sur cette machine' : rawAvailable ? ' — LibRaw disponible' : ''})</span>}
              </div>
              <button onClick={() => void toggleMark(selected, 'fav')}>{favOf(selected) ? '★ Favori' : '☆ Favori'}</button>
              <button onClick={() => void toggleMark(selected, 'note')}>Note : {ratingOf(selected)}★</button>
            </>
          )}
        </div>
        {/* Surface principale : grille de miniatures */}
        <div className="photo-grid" onWheel={(e) => { if (selected && fullscreen) { e.preventDefault(); setZoom((z) => Math.min(8, Math.max(0.1, z * (e.deltaY < 0 ? 1.1 : 0.9)))); } }}>
          {photos.map((p) => (
            <div key={p.id} className="photo-cell" title={p.logicalPath}
              style={{ borderColor: selected?.id === p.id ? 'var(--accent)' : selectedMany.has(p.id) ? 'var(--accent)' : undefined, borderStyle: selectedMany.has(p.id) && selected?.id !== p.id ? 'dashed' : 'solid' }}
              onClick={(e) => { if (e.shiftKey) { setSelectedMany((s) => { const n = new Set(s); n.has(p.id) ? n.delete(p.id) : n.add(p.id); return n; }); } else { open(p); setFullscreen(true); } }}>
              {p.metadata?.kind === 'raw'
                ? <div className="photo-thumb photo-thumb-raw">RAW<br />{p.metadata?.format ?? ''}</div>
                : <ImgThumb className="photo-thumb" src={`/api/assets/${p.id}/content`} alt={p.logicalPath} />}
              <div className="photo-cell-label">
                <span>{p.logicalPath.split('/').pop()}</span>
                <span className="muted">{ratingOf(p) ? '★'.repeat(ratingOf(p)) : ''}{favOf(p) ? ' ☆' : ''}</span>
              </div>
            </div>
          ))}
          {!photos.length && <span className="muted" style={{ padding: 16 }}>Aucune photo. Importez des fichiers (bouton « Importer… »).</span>}
        </div>
        {/* Colonne droite : réglages + EXIF compacts (désactivés sans sélection) */}
        <div className="photo-side" style={{ opacity: selected ? 1 : 0.45 }}>
          <div className="muted" style={{ marginBottom: 6 }}>Réglages{!selected && ' — sélectionnez une photo'}</div>
          {ADJUSTMENTS.map((a) => (
            <label key={a.key} style={{ display: 'block', marginBottom: 6 }}>
              <span className="muted">{a.label} ({(adjust[a.key] ?? a.def).toFixed(2)})</span>
              <input type="range" min={a.min} max={a.max} step={a.step} style={{ width: '100%' }} disabled={!selected}
                value={adjust[a.key] ?? a.def} onChange={(e) => setAdjust((s) => ({ ...s, [a.key]: Number(e.target.value) }))} />
            </label>
          ))}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button disabled={!selected || busy} onClick={() => void preview()}>Aperçu</button>
            <button onClick={() => void saveRecipe()} disabled={!selected}>Recette</button>
            <button onClick={undo} disabled={!history.length}>Annuler</button>
            <button onClick={reset}>Reset</button>
          </div>
          <div className="muted" style={{ margin: '8px 0 4px' }}>Presets</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {Object.keys(PRESETS).map((p) => <button key={p} onClick={() => applyPreset(p)}>{p}</button>)}
          </div>
          <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button disabled={busy || !selected} onClick={() => void applyToMany()}>Exporter la sélection ({selectedMany.size || (selected ? 1 : 0)})</button>
            <button disabled={busy || !selected} onClick={() => void sendToDarkroom()} title="Ouvre la photo (original immuable) dans Darkroom">→ Darkroom</button>
          </div>
          {selected && (
            <>
              <div className="muted" style={{ margin: '10px 0 6px' }}>EXIF</div>
              {Object.keys(exif).length ? (
                <dl className="photo-exif">
                  {Object.entries(exif).filter(([k]) => k !== 'hasIccProfile').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}
                </dl>
              ) : <span className="muted">Aucune métadonnée EXIF.</span>}
            </>
          )}
          {hist && (
            <>
              <div className="muted" style={{ margin: '10px 0 6px' }}>Histogramme</div>
              <svg width="100%" height="48" viewBox="0 0 224 48" preserveAspectRatio="none">
                {[hist.r, hist.g, hist.b].map((ch, ci) => ch.map((v, i) => {
                  const max = Math.max(...ch);
                  const h = max ? (v / max) * 46 : 0;
                  return <rect key={`${ci}-${i}`} x={i * 7} y={48 - h} width="6" height={h} fill={['#f66', '#6f6', '#66f'][ci]} opacity={0.7} />;
                }))}
              </svg>
            </>
          )}
        </div>
      </div>

      {/* Visionneuse plein écran */}
      {selected && fullscreen && (
        <div className="photo-viewer" onClick={() => setFullscreen(false)}>
          <div className="photo-viewer-bar" onClick={(e) => e.stopPropagation()}>
            <strong>{selected.logicalPath.split('/').pop()}</strong>
            <span className="muted">zoom {Math.round(zoom * 100)}% — ← → naviguer, +/− zoom, f favori, Échap fermer</span>
            <button onClick={() => setCompare((c) => !c)}>Comparaison {compare ? 'ON' : 'OFF'}</button>
            <button disabled={!derivKey} onClick={() => { if (derivKey) window.open(`/api/photos/${selected.id}/derivatives/${derivKey.split('/')[1]}`, '_blank'); }}>Exporter</button>
            <button onClick={() => setFullscreen(false)}>✕</button>
          </div>
          <div className="photo-viewer-stage" onWheel={(e) => { e.preventDefault(); setZoom((z) => Math.min(8, Math.max(0.1, z * (e.deltaY < 0 ? 1.1 : 0.9)))); }}>
            {isRaster ? (
              <div style={{ display: 'flex', gap: 8 }}>
                {compare && <img src={`/api/assets/${selected.id}/content`} style={{ maxHeight: '82vh', transform: `scale(${zoom})`, transformOrigin: 'center' }} alt="original" />}
                <img ref={imgRef} src={src} style={{ maxHeight: '82vh', maxWidth: '85%', transform: `scale(${zoom})`, transformOrigin: 'center' }} alt={selected.logicalPath} />
              </div>
            ) : (
              <span className="muted">RAW — {rawAvailable ? 'développez via le job raw-develop' : 'moteur LibRaw non installé sur cette machine'} ({selected.metadata?.format})</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
