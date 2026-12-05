import { useCallback, useEffect, useRef, useState } from 'react';

import { apiGet, apiPost } from './api';
import ImgThumb from './ImgThumb';

// Asset Store V14+ — bibliothèque centrale de ressources créatives.
// Originaux immuables SHA256 (backend local SSD), hors du coffre documentaire.
// Prévisualisations navigateur natives uniquement (image/audio/vidéo/texte) :
// aucun format n'est présenté comme prévisualisable s'il ne l'est pas.

type AssetCategory = 'image' | 'raw' | 'audio' | 'midi' | 'pattern' | 'video' | 'document' | 'archive' | 'other';
type PreviewKind = 'image' | 'audio' | 'video' | 'text' | null;

interface AssetDescriptor {
  id: string; logicalPath: string; size: number; mime: string; sha256: string;
  createdAt: string; metadata: Record<string, unknown>; tags: string[]; project?: string;
  category?: AssetCategory; preview?: PreviewKind; technical?: Record<string, unknown>;
  favorite?: boolean; collections?: string[]; trashedAt?: string;
}

interface Health { ok: boolean; backend: { originals: number; derivatives: number; originalBytes: number; derivativeBytes: number }; module: string }

const CATEGORY_LABELS: Record<AssetCategory, string> = {
  image: 'Images', raw: 'RAW', audio: 'Audio', midi: 'MIDI', pattern: 'Patterns',
  video: 'Vidéos', document: 'Documents', archive: 'Archives', other: 'Autres',
};

const CATEGORY_ICON: Record<AssetCategory, string> = {
  image: '🖼', raw: '📷', audio: '🔊', midi: '🎹', pattern: '🧩',
  video: '🎬', document: '📄', archive: '🗜', other: '📦',
};

const fmtSize = (n: number) => n < 1024 ? `${n} o` : n < 1048576 ? `${(n / 1024).toFixed(1)} Ko` : `${(n / 1048576).toFixed(2)} Mo`;

async function fileToB64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin);
}

export default function AssetStoreSpace() {
  const [assets, setAssets] = useState<AssetDescriptor[]>([]);
  const [categories, setCategories] = useState<{ category: AssetCategory; count: number }[]>([]);
  const [collections, setCollections] = useState<{ name: string; count: number }[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<AssetCategory | ''>('');
  const [collection, setCollection] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [sort, setSort] = useState<'name' | 'size' | 'date'>('name');
  const [selected, setSelected] = useState<AssetDescriptor | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const pick = (a: AssetDescriptor, e: { ctrlKey?: boolean; metaKey?: boolean }) => {
    setSelected(a);
    setSelectedIds((prev) => (e.ctrlKey || e.metaKey) ? (prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id]) : [a.id]);
  };
  const applyToSelected = async (path: string, body: unknown, clear = true) => {
    try { setError(''); await Promise.all(selectedIds.map((id) => apiPost(`/api/assets/${id}/${path}`, body))); if (clear) setSelectedIds([]); await load(); }
    catch (e) { setError(String((e as Error).message || e)); }
  };
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [notice, setNotice] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setError('');
      const params = new URLSearchParams();
      if (showTrash) params.set('trash', '1');
      if (category) params.set('category', category);
      if (collection) params.set('collection', collection);
      if (onlyFav) params.set('favorite', '1');
      const r = await apiGet<{ assets: AssetDescriptor[] }>(`/api/assets?${params.toString()}`);
      setAssets(r.assets);
      const c = await apiGet<{ categories: { category: AssetCategory; count: number }[] }>('/api/assets/categories');
      setCategories(c.categories);
      const col = await apiGet<{ collections: { name: string; count: number }[] }>('/api/assets/collections');
      setCollections(col.collections);
      const h = await apiGet<Health>('/api/assets/health');
      setHealth(h);
    } catch (e) { setError(String((e as Error).message || e)); }
  }, [showTrash, category, collection, onlyFav]);

  useEffect(() => { void load(); }, [load]);

  const search = async () => {
    try {
      setError('');
      const params = new URLSearchParams({ q });
      if (showTrash) params.set('trash', '1');
      const r = await apiGet<{ assets: AssetDescriptor[] }>(`/api/assets/search?${params.toString()}`);
      setAssets(r.assets);
    } catch (e) { setError(String((e as Error).message || e)); }
  };

  const importFiles = async (files: FileList | File[]) => {
    if (!files.length) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = { files: await Promise.all([...files].slice(0, 50).map(async (f) => ({
        logicalPath: `imports/${f.name}`,
        contentBase64: await fileToB64(f),
        mime: f.type || 'application/octet-stream',
        tags: ['import'],
        source: 'mother-desktop',
      }))) };
      const r = await apiPost<{ results: { ok: boolean; descriptor?: AssetDescriptor; logicalPath?: string; error?: string }[]; imported: number }>('/api/assets/import/batch', payload);
      const failed = r.results.filter((x) => !x.ok);
      const dupes = r.results.filter((x) => x.ok).length;
      setNotice(`${r.imported} importé(s)${failed.length ? ` — ${failed.length} échec(s) : ${failed.map((f) => `${f.logicalPath} (${f.error})`).join('; ')}` : ''} (contenus identiques dédupliqués)`);
      void dupes;
      await load();
    } catch (e) { setError(String((e as Error).message || e)); } finally { setBusy(false); }
  };

  const sorted = [...assets].sort((a, b) =>
    sort === 'size' ? b.size - a.size : sort === 'date' ? b.createdAt.localeCompare(a.createdAt) : a.logicalPath.localeCompare(b.logicalPath));

  const patch = async (id: string, path: string, body: unknown) => {
    try { setError(''); const d = await apiPost<AssetDescriptor>(`/api/assets/${id}/${path}`, body); setSelected(d); await load(); }
    catch (e) { setError(String((e as Error).message || e)); }
  };

  const total = assets.reduce((n, a) => n + a.size, 0);
  const selectedSrc = selected ? `/api/assets/${selected.id}/content` : '';

  return (
    <div>
      <h1>Asset Store</h1>
      <p className="muted">
        Ressources créatives stockées localement (originaux immuables, adressés par SHA256).
        {' '}{assets.length} asset(s) affiché(s), {fmtSize(total)}{health ? ` — ${health.backend.originals} original(aux) sur disque` : ''}.
      </p>
      {error && <p className="error">Erreur : {error}</p>}
      {notice && <p className="muted">{notice}</p>}

      <div className="asset-toolbar"
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); void importFiles(e.dataTransfer.files); }}
      >
        <input className="asset-search" placeholder="Rechercher (nom, tag, collection)…" value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void search()} />
        <button onClick={() => void search()}>Rechercher</button>
        <button onClick={() => void load()}>↻</button>
        <select value={category} onChange={(e) => setCategory(e.target.value as AssetCategory | '')}>
          <option value="">Toutes catégories</option>
          {categories.map((c) => <option key={c.category} value={c.category}>{CATEGORY_LABELS[c.category]} ({c.count})</option>)}
        </select>
        <select value={collection} onChange={(e) => setCollection(e.target.value)}>
          <option value="">Toutes collections</option>
          {collections.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
        </select>
        <button className={onlyFav ? 'primary' : ''} onClick={() => setOnlyFav(!onlyFav)}>★ Favoris</button>
        <button className={showTrash ? 'primary' : ''} onClick={() => setShowTrash(!showTrash)}>🗑 Corbeille</button>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="name">Tri : nom</option><option value="size">Tri : taille</option><option value="date">Tri : date</option>
        </select>
        <button onClick={() => setView(view === 'grid' ? 'list' : 'grid')}>{view === 'grid' ? '☰ Liste' : '▦ Grille'}</button>
        <label className="button-like" style={{ opacity: busy ? 0.6 : 1, borderStyle: dragOver ? 'dashed' : 'solid', borderColor: dragOver ? 'var(--green)' : undefined }}>
          {busy ? 'Import…' : 'Importer des fichiers…'}
          <input ref={fileInput} type="file" multiple hidden disabled={busy}
            onChange={(e) => { if (e.target.files?.length) void importFiles(e.target.files); e.target.value = ''; }} />
        </label>
      </div>
      {dragOver && <p className="muted">Déposez les fichiers ici pour les importer (stockage local uniquement).</p>}

      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {view === 'grid' ? (
            <div className="grid">
              {sorted.map((a) => (
                <div key={a.id} className="panel" style={{ cursor: 'pointer', borderColor: selectedIds.includes(a.id) ? 'var(--green)' : undefined, opacity: a.trashedAt ? 0.55 : 1 }}
                  onClick={(e) => pick(a, e)} title={selectedIds.length > 1 ? 'Ctrl/Cmd+clic pour désélectionner' : undefined}>
                  <div style={{ height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', borderRadius: 3, marginBottom: 8, overflow: 'hidden' }}>
                    {a.preview === 'image'
                      ? <ImgThumb src={`/api/assets/${a.id}/content`} alt={a.logicalPath} style={{ maxWidth: '100%', maxHeight: 110, objectFit: 'contain' }} />
                      : <span style={{ fontSize: 40 }}>{CATEGORY_ICON[a.category ?? 'other']}</span>}
                  </div>
                  <div style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.logicalPath}>{a.logicalPath}</div>
                  <div style={{ marginTop: 4, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="badge">{CATEGORY_LABELS[a.category ?? 'other']}</span>
                    <span className="muted" style={{ fontSize: 10 }}>{fmtSize(a.size)}</span>
                    {a.favorite && <span title="Favori">★</span>}
                    {!a.preview && a.category !== 'image' && <span className="muted" style={{ fontSize: 10 }}>stockage seul</span>}
                  </div>
                </div>
              ))}
              {!sorted.length && <p className="muted">Aucun asset dans cette vue. Importez des fichiers (bouton ou glisser-déposer).</p>}
            </div>
          ) : (
            <table>
              <thead><tr><th style={{ textAlign: 'left' }}>Chemin logique</th><th>Catégorie</th><th>Type</th><th>Taille</th><th>SHA256</th><th>Tags</th><th>★</th></tr></thead>
              <tbody>
                {sorted.map((a) => (
                  <tr key={a.id} onClick={(e) => pick(a, e)} style={{ cursor: 'pointer', opacity: a.trashedAt ? 0.55 : 1, background: selectedIds.includes(a.id) ? 'rgba(120,185,107,.08)' : undefined }}>
                    <td>{a.logicalPath}</td><td>{CATEGORY_LABELS[a.category ?? 'other']}</td><td>{a.mime}</td><td>{fmtSize(a.size)}</td>
                    <td><code title={a.sha256}>{a.sha256.slice(0, 12)}…</code></td>
                    <td>{a.tags.join(', ')}</td><td>{a.favorite ? '★' : ''}</td>
                  </tr>
                ))}
                {!sorted.length && <tr><td colSpan={7} className="muted">Aucun asset.</td></tr>}
              </tbody>
            </table>
          )}
        </div>

        {selected && selectedIds.length > 1 && (
          <div className="panel" style={{ width: 380, flexShrink: 0 }}>
            <h1 style={{ fontSize: 14 }}>{selectedIds.length} assets sélectionnés</h1>
            <p className="muted" style={{ fontSize: 11 }}>Dernier : {selected.logicalPath}. Ctrl/Cmd+clic dans la grille pour ajuster la sélection.</p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button onClick={() => void applyToSelected('trash', {})}>🗑 Corbeille</button>
              <button onClick={() => void applyToSelected('restore', {})}>♻ Restaurer</button>
              <button onClick={() => void applyToSelected('favorite', { favorite: true })}>☆ Favori</button>
              <button onClick={() => void setSelectedIds([])}>✕ Désélectionner</button>
            </div>
          </div>
        )}
        {selected && selectedIds.length <= 1 && (
          <div className="panel" style={{ width: 380, flexShrink: 0 }}>
            <h1 style={{ fontSize: 14 }}>{selected.logicalPath.split('/').pop()}</h1>
            <p className="muted" style={{ fontSize: 11, overflowWrap: 'anywhere' }}>{selected.logicalPath}</p>
            {selected.preview === 'image' && <img src={selectedSrc} alt={selected.logicalPath} style={{ maxWidth: '100%', borderRadius: 3, marginBottom: 8 }} />}
            {selected.preview === 'audio' && <audio controls src={selectedSrc} style={{ width: '100%', marginBottom: 8 }} />}
            {selected.preview === 'video' && <video controls src={selectedSrc} style={{ maxWidth: '100%', maxHeight: 200, marginBottom: 8 }} />}
            {selected.preview === 'text' && <TextPreview id={selected.id} />}
            {!selected.preview && <p className="muted" style={{ fontSize: 11 }}>Stockage seul — aucune prévisualisation pour ce format ({CATEGORY_LABELS[selected.category ?? 'other']}).</p>}

            <table style={{ marginBottom: 8 }}>
              <tbody>
                <tr><td className="muted">Catégorie</td><td>{CATEGORY_LABELS[selected.category ?? 'other']}</td></tr>
                <tr><td className="muted">Type</td><td>{selected.mime}</td></tr>
                <tr><td className="muted">Taille</td><td>{fmtSize(selected.size)}</td></tr>
                <tr><td className="muted">SHA256</td><td><code style={{ fontSize: 10 }}>{selected.sha256.slice(0, 16)}…</code></td></tr>
                <tr><td className="muted">Importé</td><td>{selected.createdAt.slice(0, 19).replace('T', ' ')}</td></tr>
                {Object.entries(selected.technical ?? {}).map(([k, v]) => (
                  <tr key={k}><td className="muted">{k}</td><td>{String(v)}</td></tr>
                ))}
                {selected.trashedAt && <tr><td className="muted">Corbeille</td><td>{selected.trashedAt.slice(0, 19).replace('T', ' ')}</td></tr>}
              </tbody>
            </table>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button onClick={() => void patch(selected.id, 'favorite', { favorite: !selected.favorite })}>{selected.favorite ? '★ Retirer favori' : '☆ Favori'}</button>
              <a className="button-like" href={`/api/assets/${selected.id}/download`} style={{ textDecoration: 'none' }}>⬇ Télécharger</a>
              {selected.trashedAt
                ? <button onClick={() => void patch(selected.id, 'restore', {})}>♻ Restaurer</button>
                : <button onClick={() => void patch(selected.id, 'trash', {})}>🗑 Corbeille</button>}
            </div>

            <div style={{ marginTop: 10 }}>
              <div className="muted" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em' }}>Tags (séparés par des virgules)</div>
              <input style={{ width: '100%', marginTop: 2 }} defaultValue={selected.tags.join(', ')} key={`tags-${selected.id}-${selected.tags.join(',')}`}
                onBlur={(e) => { const tags = e.target.value.split(',').map((t) => t.trim()).filter(Boolean); void patch(selected.id, 'metadata', { tags }); }} />
            </div>
            <div style={{ marginTop: 8 }}>
              <div className="muted" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em' }}>Collections (séparées par des virgules)</div>
              <input style={{ width: '100%', marginTop: 2 }} defaultValue={(selected.collections ?? []).join(', ')} key={`col-${selected.id}-${(selected.collections ?? []).join(',')}`}
                onBlur={(e) => { const cols = e.target.value.split(',').map((t) => t.trim()).filter(Boolean); void patch(selected.id, 'collections', { collections: cols }); }} />
            </div>
            <div style={{ marginTop: 8 }}>
              <div className="muted" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em' }}>Métadonnées</div>
              <pre style={{ fontSize: 10, maxHeight: 120, overflow: 'auto', margin: 0 }}>{JSON.stringify(selected.metadata, null, 1)}</pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TextPreview({ id }: { id: string }) {
  const [text, setText] = useState('Chargement…');
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/assets/${id}/content`).then((r) => r.text()).then((t) => {
      if (!cancelled) setText(t.length > 20000 ? t.slice(0, 20000) + '\n… (tronqué)' : t);
    }).catch((e) => { if (!cancelled) setText(`Erreur: ${String((e as Error).message || e)}`); });
    return () => { cancelled = true; };
  }, [id]);
  return <pre style={{ fontSize: 10, maxHeight: 220, overflow: 'auto', background: 'var(--bg)', padding: 8, borderRadius: 3 }}>{text}</pre>;
}
