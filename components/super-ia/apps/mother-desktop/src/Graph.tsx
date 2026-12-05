// Knowledge Studio — Mother Graph : visualisation utile du graphe documentaire
// (nœuds = notes, arêtes = wikilinks), filtres par dossier, orphelins et liens cassés.
// Rendu SVG local, aucune bibliothèque externe.
import { useEffect, useMemo, useState } from 'react';
import { apiGet } from './api';

interface GNode { path: string; folder: string; links: number; backlinks: number }
interface GEdge { from: string; to: string }
interface GraphData { nodes: GNode[]; edges: GEdge[]; broken: { from: string; target: string }[]; orphans: string[] }

export default function GraphSpace({ vault, onOpen }: { vault: string; onOpen: (path: string) => void }) {
  const [data, setData] = useState<GraphData | null>(null);
  const [error, setError] = useState('');
  const [folder, setFolder] = useState('');
  const [showBroken, setShowBroken] = useState(false);

  useEffect(() => {
    setData(null); setError('');
    apiGet<GraphData>(`/api/vaults/${vault}/graph`).then(setData).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [vault]);

  const folders = useMemo(() => [...new Set((data?.nodes ?? []).map((n) => n.folder))].sort(), [data]);
  const nodes = useMemo(() => (data?.nodes ?? []).filter((n) => !folder || n.folder === folder), [data, folder]);
  const nodeSet = useMemo(() => new Set(nodes.map((n) => n.path)), [nodes]);
  const edges = useMemo(() => (data?.edges ?? []).filter((e) => nodeSet.has(e.from) && nodeSet.has(e.to)), [data, nodeSet]);

  // Disposition : cercles concentriques par taille de cluster (déterministe, sans animation).
  const layout = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const W = 900, H = 560, cx = W / 2, cy = H / 2;
    const byFolder = new Map<string, GNode[]>();
    for (const n of nodes) { const f = n.folder; (byFolder.get(f) ?? byFolder.set(f, []).get(f)!).push(n); }
    const groups = [...byFolder.entries()].sort((a, b) => b[1].length - a[1].length);
    groups.forEach(([f, list], gi) => {
      const angle0 = (gi / Math.max(groups.length, 1)) * Math.PI * 2;
      const radius = 60 + gi * 55;
      list.forEach((n, i) => {
        const a = angle0 + (i / Math.max(list.length, 1)) * Math.PI * 2;
        pos.set(n.path, { x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius * 0.75 });
      });
    });
    return pos;
  }, [nodes]);

  if (error) return <div><h1>Graphe</h1><p className="error">{error}</p></div>;
  if (!data) return <div><h1>Graphe</h1><p className="muted">Chargement du graphe…</p></div>;

  return (
    <div>
      <h1>Graphe documentaire</h1>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 10, alignItems: 'center' }}>
        <span className="muted">{data.nodes.length} notes · {data.edges.length} liens · {data.orphans.length} orphelines · {data.broken.length} liens cassés</span>
        <select value={folder} onChange={(e) => setFolder(e.target.value)}>
          <option value="">Tous les dossiers</option>
          {folders.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <label className="muted"><input type="checkbox" checked={showBroken} onChange={(e) => setShowBroken(e.target.checked)} /> afficher les liens cassés</label>
      </div>
      <div className="panel" style={{ overflow: 'auto' }}>
        <svg viewBox="0 0 900 560" style={{ width: '100%', minWidth: 600, background: 'rgba(255,255,255,0.02)' }}>
          {edges.map((e, i) => {
            const a = layout.get(e.from), b = layout.get(e.to);
            if (!a || !b) return null;
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgba(120,200,150,0.25)" strokeWidth="1" />;
          })}
          {nodes.map((n) => {
            const p = layout.get(n.path);
            if (!p) return null;
            const r = Math.min(16, 4 + Math.min(n.backlinks, 10));
            const orphan = data.orphans.includes(n.path);
            return (
              <g key={n.path} style={{ cursor: 'pointer' }} onClick={() => onOpen(n.path)}>
                <circle cx={p.x} cy={p.y} r={r} fill={orphan ? 'rgba(200,120,80,0.7)' : 'rgba(90,180,120,0.8)'} stroke="#0b0f0c" />
                <title>{n.path} ({n.backlinks} backlinks)</title>
              </g>
            );
          })}
        </svg>
        <p className="muted">Vert = document lié · orange = orphelin (ni lien ni backlink) · clic = ouvrir dans Memory.</p>
      </div>
      {showBroken && data.broken.length > 0 && (
        <div className="panel" style={{ marginTop: 10 }}>
          <strong>Liens cassés ({data.broken.length})</strong>
          {data.broken.slice(0, 50).map((b, i) => (
            <div key={i} className="muted">{b.from} → [[{b.target}]]</div>
          ))}
        </div>
      )}
    </div>
  );
}
