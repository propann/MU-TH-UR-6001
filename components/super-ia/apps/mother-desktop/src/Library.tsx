// Knowledge Studio — Mother Library : explorateur de ressources du coffre (PDF, images,
// audio, vidéo, dessins, archives…). Miniatures et index côté Mother, jamais de duplication
// des fichiers ; le coffre reste lecture seule.
import { useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost } from './api';

interface Res { path: string; folder: string; ext: string; size: number; mtime: string; kind: string }

const KIND_LABEL: Record<string, string> = { image: 'Images', pdf: 'PDF', audio: 'Audio', video: 'Vidéo', dessin: 'Dessins', archive: 'Archives', document: 'Documents', données: 'Données', autre: 'Autres' };
const fmtSize = (n: number) => n < 1024 ? `${n} o` : n < 1e6 ? `${(n / 1024).toFixed(0)} Ko` : `${(n / 1e6).toFixed(1)} Mo`;

export default function LibrarySpace({ vault, onOpenDoc }: { vault: string; onOpenDoc: (path: string) => void }) {
  const [resources, setResources] = useState<Res[]>([]);
  const [error, setError] = useState('');
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [preview, setPreview] = useState<Res | null>(null);

  useEffect(() => {
    setResources([]); setError(''); setPreview(null);
    apiGet<{ resources: Res[] }>(`/api/vaults/${vault}/library`).then((r) => setResources(r.resources)).catch((e) => setError(e instanceof Error ? e.message : String(e)));
    apiGet<{ favorites: string[] }>(`/api/reading/favorites?vault=${vault}`).then((r) => setFavorites(r.favorites)).catch(() => {});
  }, [vault]);

  const kinds = useMemo(() => [...new Set(resources.map((r) => r.kind))].sort(), [resources]);
  const list = useMemo(() => resources.filter((r) => (!kind || r.kind === kind) && (!q || r.path.toLowerCase().includes(q.toLowerCase()))), [resources, kind, q]);

  const toggleFav = async (p: string) => {
    const r = await apiPost<{ favorite: boolean }>('/api/reading/favorites', { vault, path: p });
    setFavorites((f) => (r.favorite ? [p, ...f] : f.filter((x) => x !== p)));
  };

  const isImage = preview && preview.kind === 'image';
  const isPdf = preview && preview.kind === 'pdf';

  return (
    <div>
      <h1>Library</h1>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 10, alignItems: 'center' }}>
        <span className="muted">{resources.length} ressources · {list.length} affichées</span>
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Tous les types</option>
          {kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k] ?? k}</option>)}
        </select>
        <input placeholder="Rechercher une ressource…" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 200 }} />
      </div>
      {error && <p className="error">{error}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
        {list.map((r) => (
          <div key={r.path} className="panel" style={{ padding: 8 }}>
            <div style={{ height: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.03)', marginBottom: 6, overflow: 'hidden' }}
              onClick={() => setPreview(r)}>
              {r.kind === 'image' ? (
                <img src={`/api/docs/attachment?vault=${vault}&path=${encodeURIComponent(r.path)}`} alt={r.path} style={{ maxWidth: '100%', maxHeight: 90, cursor: 'pointer' }} />
              ) : (
                <span style={{ fontSize: 28 }}>{r.kind === 'pdf' ? '📄' : r.kind === 'audio' ? '🎵' : r.kind === 'video' ? '🎬' : r.kind === 'dessin' ? '🎨' : r.kind === 'archive' ? '🗜' : '📎'}</span>
              )}
            </div>
            <button className="linklike" style={{ textAlign: 'left', wordBreak: 'break-all' }} onClick={() => r.kind === 'dessin' && r.path.endsWith('.md') ? onOpenDoc(r.path) : setPreview(r)}>{r.path}</button>
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <span className="muted">{KIND_LABEL[r.kind] ?? r.kind} · {fmtSize(r.size)}</span>
              <button onClick={() => void toggleFav(r.path)}>{favorites.includes(r.path) ? '★' : '☆'}</button>
            </div>
          </div>
        ))}
      </div>
      {preview && (
        <div className="panel" style={{ marginTop: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>{preview.path}</strong>
            <button onClick={() => setPreview(null)}>Fermer</button>
          </div>
          <p className="muted">{KIND_LABEL[preview.kind] ?? preview.kind} · {fmtSize(preview.size)} · modifié le {new Date(preview.mtime).toLocaleString('fr-FR')}</p>
          {isImage && <img src={`/api/docs/attachment?vault=${vault}&path=${encodeURIComponent(preview.path)}`} alt={preview.path} style={{ maxWidth: '100%' }} />}
          {isPdf && <embed src={`/api/docs/attachment?vault=${vault}&path=${encodeURIComponent(preview.path)}`} type="application/pdf" style={{ width: '100%', height: '70vh' }} />}
          {!isImage && !isPdf && <p className="muted">Aperçu non intégré pour ce type — la ressource reste servie via /api/docs/attachment (lecture seule).</p>}
          {preview.kind === 'dessin' && preview.path.endsWith('.md') && (
            <button onClick={() => { setPreview(null); onOpenDoc(preview.path); }}>Ouvrir dans Memory</button>
          )}
        </div>
      )}
    </div>
  );
}
