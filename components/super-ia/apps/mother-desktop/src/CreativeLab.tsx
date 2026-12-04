import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiGet, apiPatch, apiPost } from './api';

/**
 * V17 — Mother Creative Lab : projets multimédias, composition graphique, photobook, liaison Sonic.
 * Onglets : Éléments · Composition · Photobook · Sonic · Historique.
 */

interface ProjectItem { id: string; kind: string; ref: string; label: string; folder: string; addedAt: string }
interface Project { id: string; name: string; kind: string; items: ProjectItem[]; sonic?: { pattern: string; seriesAssetIds: string[]; bpm?: number; note?: string }; composition?: CompDoc; history: { at: string; action: string; detail?: string }[]; createdAt: string; updatedAt: string }

interface Layer { id: string; type: 'image' | 'text' | 'shape'; name: string; visible: boolean; opacity: number; x: number; y: number; w: number; h: number; rotation: number; z: number; imageAssetId?: string; text?: string; fontSize?: number; color?: string; shape?: 'rect' | 'ellipse' | 'line'; fill?: string; stroke?: string }
interface CompDoc { id: string; name: string; width: number; height: number; background: string; layers: Layer[] }
interface BookPage { id: string; layout: 'full' | 'half-left' | 'half-right' | 'text'; assetIds: string[]; caption: string }

const uid = () => Math.random().toString(16).slice(2) + Date.now().toString(16);
const KINDS = ['photo', 'derivative', 'filmroll', 'drawing', 'note', 'pdf', 'sound', 'strudel', 'reference', 'composition'];

function LayerEditor({ layer, onChange }: { layer: Layer; onChange: (l: Layer) => void }) {
  const set = (patch: Partial<Layer>) => onChange({ ...layer, ...patch });
  const num = (k: keyof Layer) => (e: React.ChangeEvent<HTMLInputElement>) => set({ [k]: Number(e.target.value) } as Partial<Layer>);
  return (
    <div className="panel" style={{ marginTop: 8 }}>
      <strong>{layer.name}</strong> <span className="muted">({layer.type})</span>
      <label style={{ display: 'block' }}><input type="checkbox" checked={layer.visible} onChange={(e) => set({ visible: e.target.checked })} /> visible</label>
      {layer.type === 'image' && <input placeholder="Asset ID image" value={layer.imageAssetId ?? ''} onChange={(e) => set({ imageAssetId: e.target.value })} style={{ width: '100%' }} />}
      {layer.type === 'text' && <>
        <input value={layer.text ?? ''} onChange={(e) => set({ text: e.target.value })} style={{ width: '100%' }} />
        <input type="color" value={layer.color ?? '#000000'} onChange={(e) => set({ color: e.target.value })} />
      </>}
      {layer.type === 'shape' && <>
        <select value={layer.shape} onChange={(e) => set({ shape: e.target.value as Layer['shape'] })}>
          <option value="rect">rect</option><option value="ellipse">ellipse</option><option value="line">ligne</option>
        </select>
        <input type="color" value={layer.fill ?? '#888888'} onChange={(e) => set({ fill: e.target.value })} />
        <input type="color" value={layer.stroke ?? '#000000'} onChange={(e) => set({ stroke: e.target.value })} />
      </>}
      {[['x', 'x'], ['y', 'y'], ['w', 'larg.'], ['h', 'haut.'], ['opacity', 'opacité'], ['rotation', 'rot°'], ['z', 'z']].map(([k, label]) => (
        <label key={k} style={{ display: 'block', fontSize: 11 }} className="muted">{label}
          <input type="range" min={k === 'opacity' ? 0 : k === 'rotation' ? -180 : k === 'z' ? 0 : 0} max={k === 'opacity' ? 1 : k === 'rotation' ? 180 : k === 'z' ? 99 : 1} step={k === 'opacity' ? 0.05 : 1} value={Number(layer[k as keyof Layer])} onChange={num(k as keyof Layer)} style={{ width: '100%' }} />
        </label>
      ))}
    </div>
  );
}

export default function CreativeLabSpace() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [tab, setTab] = useState<'items' | 'compose' | 'book' | 'sonic' | 'history'>('items');
  const [error, setError] = useState('');
  const [newItem, setNewItem] = useState({ kind: 'photo', ref: '', label: '', folder: '/' });
  // composition
  const [doc, setDoc] = useState<CompDoc | null>(null);
  const [undoStack, setUndoStack] = useState<CompDoc[]>([]);
  const [selectedLayer, setSelectedLayer] = useState<string | null>(null);
  const [grid, setGrid] = useState(true);
  const [renderUrl, setRenderUrl] = useState('');
  const [previewZoom, setPreviewZoom] = useState(1);
  // photobook
  const [book, setBook] = useState<{ title: string; coverText: string; pages: BookPage[] }>({ title: 'Livre photo', coverText: '', pages: [] });
  // sonic
  const [pattern, setPattern] = useState('');
  const [syncIdx, setSyncIdx] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const loadProjects = useCallback(() => {
    apiGet<{ projects: Project[] }>('/api/creative-lab/projects').then((r) => setProjects(r.projects)).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(() => { loadProjects(); }, [loadProjects]);
  const openProject = useCallback((id: string) => {
    apiGet<{ project: Project }>(`/api/creative-lab/projects/${id}`).then((r) => {
      setProject(r.project); setError('');
      setPattern(r.project.sonic?.pattern ?? '');
      setDoc(r.project.composition ?? null); // composition persistée avec le projet
      setUndoStack([]); setSelectedLayer(null); setPreviewZoom(1);
    }).catch((e) => setError(String(e.message || e)));
  }, []);

  const refresh = async (id: string) => { const r = await apiGet<{ project: Project }>(`/api/creative-lab/projects/${id}`); setProject(r.project); };

  const pushUndo = (d: CompDoc) => { setUndoStack((s) => [...s.slice(-49), d]); };
  const undo = () => { setUndoStack((s) => { if (!s.length) return s; const prev = s[s.length - 1]; setDoc(prev); return s.slice(0, -1); }); };
  const redo = () => {}; // pile simple : undo uniquement (redo non annoncé)

  const updateDoc = (patch: Partial<CompDoc>) => { if (!doc) return; pushUndo(doc); setDoc({ ...doc, ...patch }); };
  const updateLayer = (id: string, l: Layer) => doc && updateDoc({ layers: doc.layers.map((x) => (x.id === id ? l : x)) });

  const renderPng = async () => {
    if (!doc) return;
    const r = await fetch('/api/creative-lab/compositions/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...doc, schemaVersion: 1, format: 'custom', createdAt: '', updatedAt: '' }) });
    if (!r.ok) { setError('Rendu PNG en échec'); return; }
    const blob = await r.blob();
    setRenderUrl(URL.createObjectURL(blob));
  };

  // aperçu SVG local de la composition
  const svgPreview = useMemo(() => {
    if (!doc) return '';
    const W = doc.width, H = doc.height;
    const layers = [...doc.layers].filter((l) => l.visible).sort((a, b) => a.z - b.z);
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:${doc.background}">`];
    if (grid) {
      for (let i = 1; i < 10; i++) { parts.push(`<line x1="${(W / 10) * i}" y1="0" x2="${(W / 10) * i}" y2="${H}" stroke="#3dff7f22"/>`); parts.push(`<line x1="0" y1="${(H / 10) * i}" x2="${W}" y2="${(H / 10) * i}" stroke="#3dff7f22"/>`); }
    }
    for (const l of layers) {
      const x = l.x * W, y = l.y * H, w = l.w * W, h = l.h * H;
      const common = `opacity="${l.opacity}" transform="rotate(${l.rotation} ${x + w / 2} ${y + h / 2})"`;
      if (l.type === 'image' && l.imageAssetId) parts.push(`<image data-layer="${l.id}" href="/api/assets/${l.imageAssetId}/content" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" ${common}/>`);
      else if (l.type === 'text') parts.push(`<text data-layer="${l.id}" x="${x}" y="${y + h / 2}" font-size="${l.fontSize ?? W / 40}" fill="${l.color ?? '#000'}" font-family="monospace" dominant-baseline="middle" ${common}>${(l.text ?? '').replace(/</g, '&lt;')}</text>`);
      else if (l.type === 'shape' && l.shape === 'rect') parts.push(`<rect data-layer="${l.id}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${l.fill ?? 'none'}" stroke="${l.stroke ?? '#000'}" ${common}/>`);
      else if (l.type === 'shape' && l.shape === 'ellipse') parts.push(`<ellipse data-layer="${l.id}" cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${l.fill ?? 'none'}" stroke="${l.stroke ?? '#000'}" ${common}/>`);
      else if (l.type === 'shape') parts.push(`<line data-layer="${l.id}" x1="${x}" y1="${y}" x2="${x + w}" y2="${y + h}" stroke="${l.stroke ?? '#000'}" stroke-width="2" ${common}/>`);
    }
    parts.push('</svg>');
    return parts.join('');
  }, [doc, grid]);

  // lecture synchronisée Sonic (changement d'image au rythme ; audio dans l'iframe /sonic)
  useEffect(() => {
    if (!syncing || !project?.sonic?.seriesAssetIds.length) return;
    const t = setInterval(() => setSyncIdx((i) => (i + 1) % (project.sonic!.seriesAssetIds.length)), 600);
    return () => clearInterval(t);
  }, [syncing, project]);

  const createProject = async () => {
    const name = prompt('Nom du projet :', `Projet ${new Date().toISOString().slice(0, 10)}`);
    if (!name) return;
    const r = await apiPost<{ project: Project }>('/api/creative-lab/projects', { name, kind: 'generic' });
    loadProjects(); openProject(r.project.id);
  };

  const addItem = async () => {
    if (!project || !newItem.ref) return;
    await apiPost(`/api/creative-lab/projects/${project.id}/items`, newItem);
    setNewItem({ kind: 'photo', ref: '', label: '', folder: '/' });
    refresh(project.id);
  };

  const suggestCaption = async (item: ProjectItem) => {
    if (!project) return;
    try {
      const r = await apiPost<{ reply?: string; text?: string }>('/api/chat', { model: '', messages: [{ role: 'user', content: `Propose UNE courte légende en français pour une photographie intitulée "${item.label}" (projet ${project.name}). Réponds uniquement la légende, 12 mots max.` }], maxTokens: 60 });
      const txt = (r as { reply?: string }).reply ?? JSON.stringify(r);
      const ok = confirm(`Suggestion IA locale :\n\n${txt}\n\nCopier dans le presse-papiers ?`);
      if (ok && navigator.clipboard) await navigator.clipboard.writeText(txt);
    } catch (e) { setError(String((e as Error).message || e)); }
  };

  const photoItems = project?.items.filter((i) => i.kind === 'photo' || i.kind === 'derivative') ?? [];

  return (
    <div>
      <h1>Creative Lab</h1>
      <p className="muted">Projets multimédias Mother — assets, pellicules, notes, sons, Strudel. Aucun original dupliqué ni modifié.</p>
      {error && <p className="error">Erreur réelle : {error}</p>}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div className="panel cl-projlist" style={{ width: 300, flexShrink: 0 }}>
          <h2>Projets</h2>
          <button className="primary" onClick={() => void createProject()} style={{ marginBottom: 8 }}>+ Nouveau projet</button>
          {projects.map((p) => (
            <div key={p.id} className="cl-proj" title={`${p.name} (${p.kind})`}>
              <button className="linklike" style={{ fontWeight: project?.id === p.id ? 'bold' : 'normal' }} onClick={() => openProject(p.id)}>📁 {p.name} ({p.kind})</button>
            </div>
          ))}
          {!projects.length && <p className="muted">Aucun projet.</p>}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          {!project && <p className="muted">Sélectionnez ou créez un projet.</p>}
          {project && (
            <>
              <div className="row" style={{ gap: 6, marginBottom: 8 }}>
                {[['items', 'Éléments'], ['compose', 'Composition'], ['book', 'Photobook'], ['sonic', 'Sonic'], ['history', 'Historique']].map(([t, label]) => (
                  <button key={t} className={tab === t ? 'primary' : ''} onClick={() => setTab(t as typeof tab)}>{label}</button>
                ))}
                <span className="muted" style={{ marginLeft: 'auto' }}>maj {new Date(project.updatedAt).toLocaleString('fr-FR')}</span>
              </div>

              {tab === 'items' && (
                <div>
                  <div className="row" style={{ gap: 6, marginBottom: 8 }}>
                    <select value={newItem.kind} onChange={(e) => setNewItem({ ...newItem, kind: e.target.value })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
                    <input placeholder="ref (assetId / rollId / chemin / URL)" value={newItem.ref} onChange={(e) => setNewItem({ ...newItem, ref: e.target.value })} style={{ flex: 1 }} />
                    <input placeholder="libellé" value={newItem.label} onChange={(e) => setNewItem({ ...newItem, label: e.target.value })} style={{ width: 140 }} />
                    <input placeholder="dossier logique" value={newItem.folder} onChange={(e) => setNewItem({ ...newItem, folder: e.target.value })} style={{ width: 110 }} />
                    <button className="primary" onClick={() => void addItem()}>Ajouter</button>
                  </div>
                  <table style={{ width: '100%' }}>
                    <thead><tr><th>Type</th><th>Référence</th><th>Libellé</th><th>Dossier</th><th>Ajout</th><th></th></tr></thead>
                    <tbody>
                      {project.items.map((i) => (
                        <tr key={i.id}>
                          <td><span className="badge active">{i.kind}</span></td>
                          <td><code>{i.ref.slice(0, 48)}</code></td>
                          <td>{i.label}</td>
                          <td className="muted">{i.folder}</td>
                          <td className="muted">{new Date(i.addedAt).toLocaleDateString('fr-FR')}</td>
                          <td>
                            {(i.kind === 'photo' || i.kind === 'derivative') && <button className="linklike" onClick={() => void suggestCaption(i)} title="Suggestion de légende par IA locale (validation requise)">✎ légende IA</button>}{' '}
                            <button className="linklike" onClick={async () => { await fetch(`/api/creative-lab/projects/${project.id}/items/${i.id}`, { method: 'DELETE' }); refresh(project.id); }}>✕</button>
                          </td>
                        </tr>
                      ))}
                      {!project.items.length && <tr><td colSpan={6} className="muted">Aucun élément. Ajoutez une photo (assetId), une pellicule (rollId), une note (chemin coffre)…</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'compose' && (
                <div style={{ display: 'flex', gap: 10 }}>
                  <div style={{ flex: 1 }}>
                    <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                      <button onClick={() => { const d: CompDoc = { id: uid(), name: 'A4 portrait', width: 2480, height: 3508, background: '#ffffff', layers: [] }; pushUndo(d); setDoc(d); }}>A4 portrait</button>
                      <button onClick={() => { const d: CompDoc = { id: uid(), name: 'A4 paysage', width: 3508, height: 2480, background: '#ffffff', layers: [] }; pushUndo(d); setDoc(d); }}>A4 paysage</button>
                      <button onClick={() => { const d: CompDoc = { id: uid(), name: 'A3 paysage', width: 4961, height: 3508, background: '#ffffff', layers: [] }; pushUndo(d); setDoc(d); }}>A3 paysage</button>
                      <input type="number" placeholder="L" defaultValue={1200} id="cw" style={{ width: 70 }} />
                      <input type="number" placeholder="H" defaultValue={800} id="ch" style={{ width: 70 }} />
                      <button onClick={() => { const w = Number((document.getElementById('cw') as HTMLInputElement).value) || 1200; const h = Number((document.getElementById('ch') as HTMLInputElement).value) || 800; const d: CompDoc = { id: uid(), name: `Perso ${w}×${h}`, width: w, height: h, background: '#ffffff', layers: [] }; pushUndo(d); setDoc(d); }}>Personnalisé</button>
                    </div>
                    <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                      <button onClick={() => doc && updateDoc({ layers: [...doc.layers, { id: uid(), type: 'image', name: 'Image', visible: true, opacity: 1, x: 0.1, y: 0.1, w: 0.5, h: 0.5, rotation: 0, z: doc.layers.length, imageAssetId: photoItems[0]?.ref }] })}>+ Image</button>
                      <button onClick={() => doc && updateDoc({ layers: [...doc.layers, { id: uid(), type: 'text', name: 'Texte', visible: true, opacity: 1, x: 0.1, y: 0.8, w: 0.8, h: 0.1, rotation: 0, z: doc.layers.length, text: 'Titre', color: '#111111' }] })}>+ Texte</button>
                      <button onClick={() => doc && updateDoc({ layers: [...doc.layers, { id: uid(), type: 'shape', name: 'Forme', visible: true, opacity: 1, x: 0.3, y: 0.3, w: 0.4, h: 0.3, rotation: 0, z: doc.layers.length, shape: 'rect', fill: '#dddddd', stroke: '#111111' }] })}>+ Forme</button>
                      <label className="muted"><input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> grille</label>
                      <button onClick={undo} disabled={!undoStack.length}>↶ Annuler</button>
                      <button onClick={async () => { if (doc && project) { await apiPatch(`/api/creative-lab/projects/${project.id}`, { composition: doc, action: 'save-composition' }); await refresh(project.id); } }}>💾 Enregistrer</button>
                      <button onClick={() => void renderPng()} className="primary">Rendu PNG</button>
                      {renderUrl && <a className="button-like" href={renderUrl} download="composition.png">⬇ PNG</a>}
                      <span className="muted" style={{ marginLeft: 'auto' }}>
                        <button onClick={() => setPreviewZoom((z) => Math.max(0.2, z / 1.25))}>−</button>{' '}
                        {Math.round(previewZoom * 100)}%{' '}
                        <button onClick={() => setPreviewZoom((z) => Math.min(4, z * 1.25))}>+</button>{' '}
                        <button onClick={() => setPreviewZoom(1)}>Ajuster</button>
                      </span>
                    </div>
                    {doc && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <div style={{ flex: 1, border: '1px solid var(--line)', position: 'relative', overflow: 'auto', minHeight: 320, background: '#0a0c0a' }}>
                          <div style={{ transform: `scale(${previewZoom})`, transformOrigin: 'top left' }} dangerouslySetInnerHTML={{ __html: svgPreview }} onClick={(e) => { const t = (e.target as HTMLElement).closest('[data-layer]') as HTMLElement | null; setSelectedLayer(t?.dataset.layer ?? null); }} />
                        </div>
                        <div style={{ width: 250, maxHeight: '60vh', overflowY: 'auto' }}>
                          <h3>Calques</h3>
                          {doc.layers.map((l) => (
                            <div key={l.id} style={{ display: 'flex', gap: 4, alignItems: 'center', marginBottom: 2 }}>
                              <button className="linklike" style={{ fontWeight: selectedLayer === l.id ? 'bold' : 'normal' }} onClick={() => setSelectedLayer(l.id)}>{l.visible ? '👁' : '🚫'} {l.name}</button>
                              <button className="linklike" onClick={() => updateLayer(l.id, { ...l, z: l.z - 1 })}>↑</button>
                              <button className="linklike" onClick={() => updateLayer(l.id, { ...l, z: l.z + 1 })}>↓</button>
                              <button className="linklike" onClick={() => updateDoc({ layers: doc.layers.filter((x) => x.id !== l.id) })}>✕</button>
                            </div>
                          ))}
                          {selectedLayer && doc.layers.find((l) => l.id === selectedLayer) && (
                            <LayerEditor layer={doc.layers.find((l) => l.id === selectedLayer)!} onChange={(l) => updateLayer(l.id, l)} />
                          )}
                        </div>
                      </div>
                    )}
                    {!doc && <p className="muted">Choisissez un format de page pour créer la composition.</p>}
                  </div>
                </div>
              )}

              {tab === 'book' && (
                <div>
                  <div className="row" style={{ gap: 6, marginBottom: 8 }}>
                    <input value={book.title} onChange={(e) => setBook({ ...book, title: e.target.value })} placeholder="Titre du livre" />
                    <input value={book.coverText} onChange={(e) => setBook({ ...book, coverText: e.target.value })} placeholder="Texte de couverture" style={{ flex: 1 }} />
                    <button onClick={() => setBook({ ...book, pages: [...book.pages, { id: uid(), layout: 'full', assetIds: [], caption: '' }] })}>+ Page</button>
                    <button className="primary" onClick={() => { const w = window.open('', '_blank'); if (w) { w.document.write(`<html><head><style>@page{size:A4 landscape;margin:0}body{margin:0;font-family:Georgia,serif}.page{width:297mm;height:210mm;page-break-after:always;display:flex;flex-direction:column;align-items:center;justify-content:center}img{max-width:90%;max-height:80%;object-fit:contain}</style></head><body><section class="page"><h1>${book.title}</h1><p>${book.coverText}</p></section>${book.pages.map((p, i) => `<section class="page">${p.assetIds.map((a) => `<img src="/api/assets/${a}/content"/>`).join('')}${p.caption ? `<p>${p.caption}</p>` : ''}<span style="position:absolute;bottom:8mm;right:12mm;color:#999">${i + 1}</span></section>`).join('')}</body></html>`); w.document.close(); setTimeout(() => w.print(), 800); } }}>⬇ Export PDF (impression)</button>
                  </div>
                  {book.pages.map((p, idx) => (
                    <div key={p.id} className="panel" style={{ marginBottom: 6 }}>
                      <div className="row" style={{ gap: 6 }}>
                        <strong>Page {idx + 1}</strong>
                        <select value={p.layout} onChange={(e) => { const ps = [...book.pages]; ps[idx] = { ...p, layout: e.target.value as BookPage['layout'] }; setBook({ ...book, pages: ps }); }}>
                          <option value="full">pleine page</option><option value="half-left">2 images</option><option value="half-right">2 images (droite)</option><option value="text">texte</option>
                        </select>
                        <input placeholder="assets (ids séparés par des virgules)" value={p.assetIds.join(',')} onChange={(e) => { const ps = [...book.pages]; ps[idx] = { ...p, assetIds: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }; setBook({ ...book, pages: ps }); }} style={{ flex: 1 }} />
                        <button className="linklike" onClick={() => { const ps = [...book.pages]; ps[idx] = { ...p, assetIds: [...p.assetIds, ...photoItems.map((i) => i.ref)] }; setBook({ ...book, pages: ps }); }}>+ photos du projet</button>
                        <button className="linklike" onClick={() => setBook({ ...book, pages: book.pages.filter((x) => x.id !== p.id) })}>✕</button>
                      </div>
                      <input placeholder="Légende" value={p.caption} onChange={(e) => { const ps = [...book.pages]; ps[idx] = { ...p, caption: e.target.value }; setBook({ ...book, pages: ps }); }} style={{ width: '100%', marginTop: 4 }} />
                    </div>
                  ))}
                </div>
              )}

              {tab === 'sonic' && project && (
                <div className="panel">
                  <h2>Liaison Sonic ↔ série photo</h2>
                  <p className="muted">La composition Strudel reste éditée dans Sonic Studio (iframe <code>/sonic</code> ci-dessous). Ici : association série d'images + lecture synchronisée (changement d'image toutes les 600 ms). Aucun export vidéo/audio n'est annoncé.</p>
                  <textarea value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="// pattern Strudel associé au projet" style={{ width: '100%', height: 90, fontFamily: 'monospace' }} />
                  <div className="row" style={{ gap: 6, margin: '6px 0' }}>
                    <button className="primary" onClick={async () => { await apiPost(`/api/creative-lab/projects/${project.id}/sonic`, { pattern, seriesAssetIds: photoItems.map((i) => i.ref), bpm: 120 }); refresh(project.id); }}>Enregistrer la liaison</button>
                    <button onClick={() => { setSyncing((s) => !s); setSyncIdx(0); }}>{syncing ? '■ Stop' : '▶ Lecture synchronisée'}</button>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <div style={{ flex: 1, minHeight: 200, border: '1px solid var(--line)', textAlign: 'center' }}>
                      {project.sonic?.seriesAssetIds.length ? (
                        <img src={`/api/assets/${project.sonic.seriesAssetIds[syncIdx % project.sonic.seriesAssetIds.length]}/content`} style={{ maxWidth: '100%', maxHeight: 300 }} />
                      ) : <p className="muted">Aucune série associée (ajoutez des photos au projet).</p>}
                    </div>
                    <iframe src="/sonic" title="Sonic" sandbox="allow-scripts allow-same-origin" style={{ width: '45%', height: 260, border: '1px solid var(--line)' }} />
                  </div>
                </div>
              )}

              {tab === 'history' && (
                <div className="panel">
                  <h2>Historique du projet</h2>
                  <ul>{project.history.slice().reverse().map((h, i) => <li key={i}><code>{new Date(h.at).toLocaleString('fr-FR')}</code> — {h.action}{h.detail ? ` (${h.detail})` : ''}</li>)}</ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
