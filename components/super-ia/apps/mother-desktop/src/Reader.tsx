// Knowledge Studio — Mother Reader : rendu Markdown complet, sommaire, plein écran,
// zoom, recherche dans le document, favoris, historique, annotations (stockées hors coffre).
// Aucun HTML brut : tout passe par des nœuds texte React (pas de scripts issus des documents).
import { useEffect, useMemo, useState } from 'react';
import { parseMarkdown, inlineTokens, highlightCode, tableOfContents, frontmatter, parseMermaidGraph } from '../../../dist/web/markdown.js';
import { apiGet, apiPost } from './api';

interface Annotation { id: string; quote: string; note: string; createdAt: string }

function Marked({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return <>{parts.map((p, i) => (i % 2 === 1 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))}</>;
}

function Inline({ text, onLink, currentDir, vault, query }: { text: string; onLink: (t: string) => void; currentDir: string; vault: string; query: string }) {
  return <>{inlineTokens(text).map((t, i) => {
    if (t.kind === 'bold') return <strong key={i}><Marked text={t.text} query={query} /></strong>;
    if (t.kind === 'italic') return <em key={i}><Marked text={t.text} query={query} /></em>;
    if (t.kind === 'code') return <code key={i}>{t.text}</code>;
    if (t.kind === 'wikilink') return <button key={i} className="linklike" onClick={() => onLink(t.target!)}>{`[[${t.text}]]`}</button>;
    if (t.kind === 'link' && t.target && !/^https?:/i.test(t.target)) return <button key={i} className="linklike" onClick={() => onLink(t.target!)}>{t.text}</button>;
    if (t.kind === 'link' && t.target) return <a key={i} href={t.target} target="_blank" rel="noreferrer">{t.text}</a>;
    if (t.kind === 'image' && t.target) {
      const rel = t.target.startsWith('/') ? t.target.slice(1) : (currentDir ? currentDir + '/' : '') + t.target;
      return <img key={i} alt={t.alt || ''} src={`/api/docs/attachment?vault=${vault}&path=${encodeURIComponent(rel)}`} style={{ maxWidth: '100%' }} />;
    }
    return <span key={i}><Marked text={t.text} query={query} /></span>;
  })}</>;
}

function Block({ block, onLink, currentDir, vault, zoom, query }: { block: any; onLink: (t: string) => void; currentDir: string; vault: string; zoom: number; query: string }) {
  const mark = (text: string) => {
    if (!query.trim()) return text;
    const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return <>{parts.map((p, i) => i % 2 === 1 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>)}</>;
  };
  switch (block.type) {
    case 'heading': {
      const Tag = (`h${Math.min(block.level, 6)}`) as any;
      return <Tag id={block.anchor} style={{ fontSize: `${zoom}em` }}>{mark(block.text)}</Tag>;
    }
    case 'paragraph': return <p>{block.text.split('\n').map((l: string, i: number) => <span key={i}>{i > 0 && <br />}<Inline text={l} onLink={onLink} currentDir={currentDir} vault={vault} query={query} /></span>)}</p>;
    case 'list': {
      const items = block.items.map((it: string, i: number) => {
        const task = block.tasks?.[i];
        const content = <Inline text={it} onLink={onLink} currentDir={currentDir} vault={vault} query={query} />;
        return task
          ? <li key={i}><input type="checkbox" checked={task.done} readOnly disabled /> {content}</li>
          : <li key={i}>{content}</li>;
      });
      if (!block.ordered && block.tasks?.some(Boolean)) return <ul className="tasks">{items}</ul>;
      return block.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case 'callout': return (
      <div className={`callout ${block.kind}`}>
        <div className="callout-title">! {block.kind}{block.title ? ` — ${block.title}` : ''}</div>
        {block.text.split('\n').map((l: string, i: number) => <p key={i} style={{ margin: '4px 0' }}><Inline text={l} onLink={onLink} currentDir={currentDir} vault={vault} query={query} /></p>)}
      </div>
    );
    case 'code': return (
      <pre style={{ fontSize: `${zoom * 0.85}em` }}><div className="muted" style={{ fontSize: '0.75em' }}>{block.lang || 'code'}</div>
        <code>{highlightCode(block.code, block.lang).map((t: any, i: number) => <span key={i} style={t.isKeyword ? { color: '#7ee787' } : undefined}>{t.text}</span>)}</code>
      </pre>
    );
    case 'table': return (
      <div style={{ overflowX: 'auto' }}>
        <table><thead><tr>{block.head.map((c: string, i: number) => <th key={i}>{mark(c)}</th>)}</tr></thead>
          <tbody>{block.rows.map((r: string[], ri: number) => <tr key={ri}>{r.map((c: string, ci: number) => <td key={ci}>{mark(c)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    );
    case 'quote': return <blockquote>{mark(block.text)}</blockquote>;
    // KNOWLEDGE-STUDIO-02 : vrai rendu graphique SVG (React, sans HTML brut) pour graph TD/LR ;
    // autres syntaxes Mermaid -> source étiquetée (jamais présentée comme un diagramme fonctionnel).
    case 'diagram': {
      const g = parseMermaidGraph(block.code);
      if (!g) return (
        <div className="mermaid-block" style={{ border: '1px solid rgba(120,200,150,0.25)', borderRadius: 6, margin: '0.8em 0', padding: '0.6em 0.8em', background: 'rgba(120,200,150,0.05)' }}>
          <div className="muted" style={{ fontSize: '0.75em', marginBottom: '0.4em' }}>Diagramme Mermaid (source, rendu non supporté)</div>
          <pre style={{ margin: 0, overflowX: 'auto' }}><code>{block.code}</code></pre>
        </div>
      );
      const w = Math.max(...g.nodes.map((n) => n.x)) + 160;
      const h = Math.max(...g.nodes.map((n) => n.y)) + 70;
      const pos = new Map(g.nodes.map((n) => [n.id, n]));
      const horiz = g.dir === 'LR' || g.dir === 'RL';
      return (
        <svg role="img" aria-label="Diagramme Mermaid" viewBox={`0 0 ${w} ${h}`} style={{ maxWidth: '100%', border: '1px solid rgba(120,200,150,0.25)', borderRadius: 6, background: '#0b0f0c' }}>
          {g.edges.map((e, i) => {
            const a = pos.get(e.from), b = pos.get(e.to);
            if (!a || !b) return null;
            const x1 = horiz ? a.x + 140 : a.x + 70, y1 = horiz ? a.y + 24 : a.y + 48;
            const x2 = horiz ? b.x : b.x + 70, y2 = horiz ? b.y + 24 : b.y;
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#7ee787" strokeWidth="1.5" markerEnd="url(#arrow)" />;
          })}
          <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#7ee787" /></marker></defs>
          {g.nodes.map((n) => (
            <g key={n.id}>
              <rect x={n.x} y={n.y} width="140" height="48" rx="6" fill="rgba(120,200,150,0.08)" stroke="#7ee787" strokeOpacity="0.5" />
              <text x={n.x + 70} y={n.y + 28} textAnchor="middle" fill="#c9f5d8" fontSize="12">{n.label}</text>
            </g>
          ))}
        </svg>
      );
    }
    case 'hr': return <hr />;
    default: return null;
  }
}

interface ReaderProps {
  doc: { path: string; content: string };
  vault: string;
  onLink: (t: string) => void;
  width?: number | 'full';   // V19 : largeur de lecture réglable
  fontSize?: number;         // V19 : taille de base en px
  tocOpen?: boolean;         // V19 : sommaire escamotable (contrôlé par Memory)
  onToggleToc?: () => void;
}

export default function Reader({ doc, vault, onLink, width = 'full', fontSize, tocOpen: tocOpenProp, onToggleToc }: ReaderProps) {
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [query, setQuery] = useState('');
  const [tocOpenLocal, setTocOpenLocal] = useState(true);
  const tocOpen = tocOpenProp ?? tocOpenLocal;
  const setTocOpen = (v: boolean) => { if (onToggleToc) onToggleToc(); else setTocOpenLocal(v); };
  const [favorite, setFavorite] = useState(false);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [note, setNote] = useState('');
  const [selQuote, setSelQuote] = useState('');
  const currentDir = doc.path.includes('/') ? doc.path.slice(0, doc.path.lastIndexOf('/')) : '';

  const blocks = useMemo(() => parseMarkdown(doc.content), [doc.content]);
  const toc = useMemo(() => tableOfContents(doc.content), [doc.content]);
  // KNOWLEDGE-STUDIO-01 : métadonnées YAML (titre, auteur, date, source, tags) affichées en tête.
  const meta = useMemo(() => frontmatter(doc.content), [doc.content]);
  const metaLine = ['title', 'author', 'date', 'source', 'tags'].filter((k) => meta[k]).map((k) => `${k}: ${meta[k]}`).join(' · ');
  const isPdf = doc.path.toLowerCase().endsWith('.pdf');
  const isImage = /\.(png|jpe?g|gif|webp|svg)$/i.test(doc.path);

  useEffect(() => {
    setFavorite(false); setAnnotations([]); setNote(''); setSelQuote(''); setQuery('');
    apiGet<{ favorites: string[] }>(`/api/reading/favorites?vault=${vault}`).then((r) => setFavorite(r.favorites.includes(doc.path))).catch(() => {});
    apiGet<{ annotations: Annotation[] }>(`/api/reading/annotations?vault=${vault}&path=${encodeURIComponent(doc.path)}`).then((r) => setAnnotations(r.annotations)).catch(() => {});
    apiPost('/api/reading/history', { vault, path: doc.path }).catch(() => {});
  }, [doc.path, vault]);

  const addAnnotation = async () => {
    if (!selQuote && !note.trim()) return;
    const r = await apiPost<{ annotation: Annotation }>('/api/reading/annotations', { vault, path: doc.path, quote: selQuote, note });
    setAnnotations((a) => [r.annotation, ...a]); setNote(''); setSelQuote('');
  };

  const baseSize = fontSize ?? 15;
  const body = isPdf ? (
    <embed src={`/api/docs/attachment?vault=${vault}&path=${encodeURIComponent(doc.path)}`} type="application/pdf" style={{ width: '100%', height: 'calc(100vh - 200px)' }} />
  ) : isImage ? (
    <img alt={doc.path} src={`/api/docs/attachment?vault=${vault}&path=${encodeURIComponent(doc.path)}`} style={{ maxWidth: '100%' }} />
  ) : (
    <div className="reader-doc" style={{ fontSize: `${(baseSize * zoom).toFixed(1)}px`, lineHeight: 1.65 }}>
      {metaLine && <div className="muted" style={{ fontSize: '0.8em', borderBottom: '1px solid rgba(120,200,150,0.2)', paddingBottom: '0.5em', marginBottom: '0.8em' }}>{metaLine}</div>}
      {blocks.map((b, i) => <Block key={i} block={b} onLink={onLink} currentDir={currentDir} vault={vault} zoom={zoom} query={query} />)}
    </div>
  );

  return (
    <div className={fullscreen ? 'reader-fullscreen' : ''} style={fullscreen ? undefined : { display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0, flex: 1, minWidth: 0 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 8, alignItems: 'center', flex: 'none' }}>
        {!isPdf && !isImage && <button onClick={() => setTocOpen(!tocOpen)}>{tocOpen ? '▸ Sommaire' : '▸ Sommaire'}</button>}
        <button onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)))}>A−</button>
        <button onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(2)))}>A+</button>
        <button onClick={() => setFullscreen(!fullscreen)}>{fullscreen ? 'Quitter plein écran' : 'Plein écran'}</button>
        <button onClick={async () => setFavorite((await apiPost<{ favorite: boolean }>('/api/reading/favorites', { vault, path: doc.path })).favorite)}>
          {favorite ? '★' : '☆'}
        </button>
        {!isPdf && !isImage && (
          <input placeholder="Rechercher dans le document…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ minWidth: 160, width: 'auto' }} />
        )}
      </div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flex: 1, minHeight: 0, minWidth: 0 }}>
        {tocOpen && !isPdf && !isImage && toc.length > 0 && (
          <div className="panel" style={{ minWidth: 180, maxWidth: 240, maxHeight: 'calc(100vh - 220px)', overflow: 'auto', flex: 'none' }}>
            <strong>Sommaire</strong>
            {toc.map((t) => (
              <div key={t.anchor} style={{ marginLeft: (t.level - 1) * 12 }}>
                <a href={`#${t.anchor}`} className="linklike" style={{ fontSize: '0.9em' }}>{t.text}</a>
              </div>
            ))}
          </div>
        )}
        <div className={`read-wrap ${width === 'full' ? 'wfull' : `w${width}`}`} style={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'auto', maxHeight: fullscreen ? '92vh' : 'calc(100vh - 210px)' }}>
          {body}
          {!isPdf && !isImage && (
            <div className="panel" style={{ marginTop: 16 }}>
              <strong>Annotations</strong> <span className="muted">(stockées dans Mother, jamais dans le document)</span>
              <div className="row" style={{ margin: '6px 0', flexWrap: 'wrap' }}>
                <button onClick={() => { const s = window.getSelection()?.toString().slice(0, 500) ?? ''; setSelQuote(s); }}>Utiliser la sélection</button>
                <input placeholder="Citation sélectionnée…" value={selQuote} onChange={(e) => setSelQuote(e.target.value.slice(0, 500))} style={{ minWidth: 220 }} />
                <input placeholder="Note…" value={note} onChange={(e) => setNote(e.target.value.slice(0, 4000))} style={{ minWidth: 220 }} />
                <button className="primary" onClick={() => void addAnnotation()}>Annoter</button>
              </div>
              {annotations.map((a) => (
                <div key={a.id} className="panel" style={{ marginBottom: 6 }}>
                  {a.quote && <blockquote style={{ margin: '0 0 6px' }}>{a.quote}</blockquote>}
                  {a.note && <p style={{ margin: 0 }}>{a.note}</p>}
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="muted">{new Date(a.createdAt).toLocaleString('fr-FR')}</span>
                    <button onClick={async () => { await apiPost('/api/reading/annotations/delete', { id: a.id }); setAnnotations((x) => x.filter((y) => y.id !== a.id)); }}>Supprimer</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
