// Knowledge Studio — Mother Canvas : atelier de dessin local (SVG, aucune lib externe, aucun CDN).
// Édition dans le coffre de travail (memory) ; les dessins historiques (.canvas, .excalidraw.md)
// s'ouvrent en LECTURE SEULE. Export SVG/PNG. Sauvegarde en JSON Canvas.
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiGet, apiPost } from './api';
import { parseCanvasJson, parseExcalidrawMd, type CanvasDoc, type CanvasEl } from '../../../dist/web/canvas-formats.js';

type El = CanvasEl;

export { parseCanvasJson, parseExcalidrawMd };

// ---------- Éditeur ----------
export default function CanvasSpace({ vault, path, readonly }: { vault: string; path: string; readonly: boolean }) {
  const [doc, setDoc] = useState<CanvasDoc>({ elements: [] });
  const [tool, setTool] = useState<'select' | 'pen' | 'rect' | 'ellipse' | 'arrow' | 'text' | 'image'>('pen');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [undo, setUndo] = useState<CanvasDoc[]>([]);
  const [redo, setRedo] = useState<CanvasDoc[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [drag, setDrag] = useState<any>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const load = async () => {
    try {
      const d = await apiGet<{ content: string }>(`/api/docs/file?vault=${vault}&path=${encodeURIComponent(path)}`);
      if (path.endsWith('.canvas')) setDoc(parseCanvasJson(d.content));
      else setDoc(parseExcalidrawMd(d.content));
      setStatus('Dessin historique ouvert en lecture seule.');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };
  useEffect(() => { if (path) void load(); }, [path]);

  const commit = (next: CanvasDoc) => { setUndo((u) => [...u.slice(-49), doc]); setRedo([]); setDoc(next); };
  const pos = (e: any) => {
    const r = svgRef.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / zoom - pan.x, (e.clientY - r.top) / zoom - pan.y];
  };
  const onDown = (e: any) => {
    if (readonly) return;
    const [x, y] = pos(e);
    if (tool === 'pen') setDrag({ type: 'pen', pts: [[x, y]] });
    else if (tool === 'rect' || tool === 'ellipse') setDrag({ type: tool, x, y, w: 0, h: 0 });
    else if (tool === 'arrow') setDrag({ type: 'arrow', x1: x, y1: y, x2: x, y2: y });
    else if (tool === 'text') { const t = prompt('Texte :', ''); if (t) commit({ elements: [...doc.elements, { id: 'e' + Date.now(), type: 'text', x, y, text: t }] }); }
    else if (tool === 'image') { const src = prompt('Chemin de la pièce jointe (ex. Attachments/img.png) :', ''); if (src) commit({ elements: [...doc.elements, { id: 'e' + Date.now(), type: 'image', x, y, w: 120, h: 90, src }] }); }
  };
  const onMove = (e: any) => {
    if (!drag) return;
    const [x, y] = pos(e);
    if (drag.type === 'pen') setDrag({ ...drag, pts: [...drag.pts, [x, y]] });
    else if (drag.type === 'rect' || drag.type === 'ellipse') setDrag({ ...drag, w: x - drag.x, h: y - drag.y });
    else if (drag.type === 'arrow') setDrag({ ...drag, x2: x, y2: y });
  };
  const onUp = () => {
    if (!drag) return;
    const el = { id: 'e' + Date.now(), ...drag } as El;
    commit({ elements: [...doc.elements, el] });
    setDrag(null);
  };

  const save = async () => {
    if (readonly) return;
    try {
      const content = JSON.stringify({ nodes: doc.elements.map((e) => e.type === 'pen' ? { id: e.id, type: 'draw', x: e.pts[0]?.[0] ?? 0, y: e.pts[0]?.[1] ?? 0, points: e.pts.map(([x, y]) => [x - (e.pts[0]?.[0] ?? 0), y - (e.pts[0]?.[1] ?? 0)]) } : e), edges: [] }, null, 2);
      await apiPost('/api/docs/file', { vault, path, content });
      setStatus(`Sauvegardé : ${path}`);
    } catch (e) { setError((e as Error).message); }
  };

  const exportSvg = () => {
    const svg = svgRef.current!;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = path.replace(/\.[^.]+$/, '') + '.svg'; a.click();
  };
  const exportPng = () => {
    const svg = svgRef.current!;
    const data = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 1200 * zoom; c.height = 800 * zoom;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#0b0f0c'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const a = document.createElement('a');
      a.href = c.toDataURL('image/png'); a.download = path.replace(/\.[^.]+$/, '') + '.png'; a.click();
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
  };

  const els = useMemo(() => [...doc.elements, ...(drag ? [drag as El] : [])], [doc, drag]);

  return (
    <div>
      <h1>Canvas {readonly && <span className="badge planned">lecture seule</span>}</h1>
      <div className="row" style={{ flexWrap: 'wrap', gap: 4, marginBottom: 8, alignItems: 'center' }}>
        {!readonly && ['select', 'pen', 'rect', 'ellipse', 'arrow', 'text', 'image'].map((t) => (
          <button key={t} className={tool === t ? 'primary' : ''} onClick={() => setTool(t as any)}>{t}</button>
        ))}
        <button onClick={() => setZoom((z) => Math.max(0.2, +(z - 0.2).toFixed(2)))}>−</button>
        <button onClick={() => setZoom((z) => Math.min(4, +(z + 0.2).toFixed(2)))}>+</button>
        {!readonly && <button onClick={() => { if (undo.length) { const p = undo[undo.length - 1]; setUndo((u) => u.slice(0, -1)); setRedo((r) => [...r, doc]); setDoc(p); } }}>↶</button>}
        {!readonly && <button onClick={() => { if (redo.length) { const n = redo[redo.length - 1]; setRedo((r) => r.slice(0, -1)); setUndo((u) => [...u, doc]); setDoc(n); } }}>↷</button>}
        {!readonly && <button className="primary" onClick={() => void save()}>Sauvegarder</button>}
        <button onClick={exportSvg}>Export SVG</button>
        <button onClick={exportPng}>Export PNG</button>
        <span className="muted">{path}</span>
      </div>
      {error && <p className="error">{error}</p>}
      {status && <p className="muted">{status}</p>}
      <div className="panel" style={{ overflow: 'auto', maxHeight: '72vh' }}>
        <svg ref={svgRef} viewBox={`${pan.x} ${pan.y} ${1200 / zoom} ${800 / zoom}`} style={{ width: '100%', minWidth: 700, background: doc.appState?.viewBackgroundColor ?? '#0b0f0c', touchAction: 'none' }}
          onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}>
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#5ab478" />
            </marker>
          </defs>
          {els.map((e) => {
            if (e.type === 'pen') return <polyline key={e.id} points={e.pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#5ab478" strokeWidth="2" />;
            if (e.type === 'rect') return <rect key={e.id} x={Math.min(e.x, e.x + e.w)} y={Math.min(e.y, e.y + e.h)} width={Math.abs(e.w)} height={Math.abs(e.h)} fill="none" stroke="#5ab478" strokeWidth="2" />;
            if (e.type === 'ellipse') return <ellipse key={e.id} cx={e.x + e.w / 2} cy={e.y + e.h / 2} rx={Math.abs(e.w) / 2} ry={Math.abs(e.h) / 2} fill="none" stroke="#5ab478" strokeWidth="2" />;
            if (e.type === 'arrow') return <line key={e.id} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke="#5ab478" strokeWidth="2" markerEnd="url(#arr)" />;
            if (e.type === 'text') return <text key={e.id} x={e.x} y={e.y} fill="#cfe8d8" fontSize="16">{e.text}</text>;
            if (e.type === 'image') return <image key={e.id} href={`/api/docs/attachment?vault=${vault}&path=${encodeURIComponent(e.src)}`} x={e.x} y={e.y} width={e.w} height={e.h} />;
            return null;
          })}
        </svg>
      </div>
    </div>
  );
}
