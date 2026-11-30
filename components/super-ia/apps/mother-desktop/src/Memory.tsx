// V08 — Mother Memory : espace documentaire du cockpit (coffre local, Markdown).
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiPost, apiPut } from './api';

interface Vault { id: string; name: string; root: string; mode: string; available: boolean; files: number; scannedAt: string; isDefault: boolean }
interface DocNode { name: string; path: string; type: 'file' | 'dir'; size: number; mtime: string }
interface DocContent {
  path: string; content: string; sha256: string; mtime: string;
  frontmatter: Record<string, string>; tags: string[]; links: string[];
}
interface SaveResult { ok: boolean; path: string; sha256: string; conflict: boolean; currentSha256?: string }

// Rendu Markdown minimal, local, sans bibliothèque externe : titres, gras, code, listes, liens [[...]] cliquables.
function renderMarkdown(src: string, onLink: (target: string) => void, currentDir: string, vault: string): React.ReactNode[] {
  const lines = src.split('\n');
  const out: React.ReactNode[] = [];
  let list: string[] = [];
  let inCode = false;
  let code: string[] = [];
  const inline = (text: string, keyPrefix: string): React.ReactNode[] => {
    const parts: React.ReactNode[] = [];
    const re = /(!\[([^\]]*)\]\(([^)]+)\))|(\[\[([^\]]+)\]\])|(\*\*([^*]+)\*\*)|(`([^`]+)`)/g;
    let last = 0; let m: RegExpExecArray | null; let i = 0;
    while ((m = re.exec(text))) {
      if (m.index > last) parts.push(text.slice(last, m.index));
      if (m[2] !== undefined) {
        parts.push(<img key={`${keyPrefix}-${i++}`} alt={m[2]} src={m[3].startsWith('http') ? '#' : `/api/docs/attachment?vault=${vault}&path=${encodeURIComponent(m[3].startsWith('/') ? m[3].slice(1) : (currentDir ? currentDir + '/' : '') + m[3])}`} style={{ maxWidth: '100%' }} />);
      } else if (m[5]) {
        const target = m[5].trim();
        parts.push(<button key={`${keyPrefix}-${i++}`} className="linklike" onClick={() => onLink(target)}>{`[[${target}]]`}</button>);
      } else if (m[7]) parts.push(<strong key={`${keyPrefix}-${i++}`}>{m[7]}</strong>);
      else if (m[9]) parts.push(<code key={`${keyPrefix}-${i++}`}>{m[9]}</code>);
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
  };
  const flushList = (key: string) => {
    if (list.length) { out.push(<ul key={key}>{list.map((l, i) => <li key={i}>{inline(l, `${key}-${i}`)}</li>)}</ul>); list = []; }
  };
  lines.forEach((line, i) => {
    const key = `l${i}`;
    if (line.startsWith('```')) {
      if (inCode) { out.push(<pre key={key}><code>{code.join('\n')}</code></pre>); inCode = false; code = []; } else { inCode = true; code = []; }
      return;
    }
    if (inCode) { code.push(line); return; }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { flushList(key); const level = h[1].length; out.push(<>{level === 1 ? <h1 key={key}>{inline(h[2], key)}</h1> : level === 2 ? <h2 key={key}>{inline(h[2], key)}</h2> : <h3 key={key}>{inline(h[2], key)}</h3>}</>); return; }
    if (/^---\s*$/.test(line)) { flushList(key); out.push(<hr key={key} />); return; }
    const li = line.match(/^\s*[-*]\s+(.*)$/);
    if (li) { list.push(li[1]); return; }
    flushList(key);
    if (line.trim()) out.push(<p key={key}>{inline(line, key)}</p>);
  });
  flushList('end');
  if (inCode) out.push(<pre key="endcode"><code>{code.join('\n')}</code></pre>);
  return out;
}

function dirOf(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

export default function MemorySpace() {
  const [root, setRoot] = useState<DocNode[]>([]);
  const [openDirs, setOpenDirs] = useState<Record<string, DocNode[] | undefined>>({ '': undefined });
  const [current, setCurrent] = useState<DocContent | null>(null);
  const [draft, setDraft] = useState('');
  const [baseSha, setBaseSha] = useState('');
  const [conflict, setConflict] = useState<string | null>(null);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ path: string; excerpt: string; score: number }[] | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [showTrash, setShowTrash] = useState(false);
  const [trash, setTrash] = useState<DocNode[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [defaultVault, setDefaultVault] = useState<string | null>(null);
  const [vault, setVault] = useState('memory');
  const [mountPath, setMountPath] = useState('');
  const [mountName, setMountName] = useState('');
  const [mountRw, setMountRw] = useState(false);
  const [showMount, setShowMount] = useState(false);
  const [backlinks, setBacklinks] = useState<string[]>([]);
  const defaultApplied = useRef(false);

  const refreshRoot = useCallback(async () => {
    try {
      const [tree, rec, v] = await Promise.all([
        apiGet<{ entries: DocNode[] }>(`/api/docs/tree?vault=${vault}&path=`),
        apiGet<{ recent: string[] }>(`/api/docs/recent?vault=${vault}`),
        apiGet<{ vaults: Vault[]; defaultVault: string | null }>('/api/vaults'),
      ]);
      setRoot(tree.entries);
      setOpenDirs((d) => ({ ...d, '': tree.entries }));
      setRecent(rec.recent);
      setVaults(v.vaults);
      setDefaultVault(v.defaultVault);
      // Le coffre par défaut (ex. SuperIA-Vault sur Google Drive) s'ouvre directement — une seule fois au chargement.
      if (!defaultApplied.current && v.defaultVault && v.vaults.some((x) => x.id === v.defaultVault)) {
        defaultApplied.current = true;
        setVault(v.defaultVault);
      }
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [vault]);

  useEffect(() => { void refreshRoot(); }, [refreshRoot]);

  const toggleDir = async (path: string) => {
    if (openDirs[path] !== undefined) { setOpenDirs((d) => ({ ...d, [path]: undefined })); return; }
    try {
      const tree = await apiGet<{ entries: DocNode[] }>(`/api/docs/tree?vault=${vault}&path=${encodeURIComponent(path)}`);
      setOpenDirs((d) => ({ ...d, [path]: tree.entries }));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };

  const openDoc = async (path: string) => {
    try {
      const doc = await apiGet<DocContent>(`/api/docs/file?vault=${vault}&path=${encodeURIComponent(path)}`);
      setCurrent(doc); setDraft(doc.content); setBaseSha(doc.sha256); setConflict(null); setMode('edit'); setResults(null);
      apiGet<{ backlinks: string[] }>(`/api/docs/backlinks?vault=${vault}&path=${encodeURIComponent(path)}`).then((b) => setBacklinks(b.backlinks)).catch(() => setBacklinks([]));
      setError('');
      void refreshRoot();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };

  const save = async () => {
    if (!current) return;
    try {
      const res = await apiPut<SaveResult>('/api/docs/file', { vault, path: current.path, content: draft, baseSha256: baseSha });
      setBaseSha(res.sha256); setConflict(null); setStatus(`Enregistré · ${res.sha256.slice(0, 12)}`);
      void refreshRoot();
    } catch (e) {
      const err = e as Error & { status?: number; data?: { currentSha256?: string } };
      if (err.status === 409) setConflict(`Conflit : le fichier a changé sur le serveur (SHA256 ${err.data?.currentSha256?.slice(0, 12)}…). Recharge la version serveur ou écrase.`);
      else setError(err.message);
    }
  };

  const newNote = async () => {
    const name = prompt('Nom de la note (dans le dossier courant) :', 'Nouvelle note.md');
    if (!name) return;
    const path = (current ? dirOf(current.path) : '') + (current && dirOf(current.path) ? '/' : '') + name;
    try {
      await apiPost('/api/docs/file', { vault, path, content: `# ${name.replace(/\.md$/i, '')}\n\n` });
      setStatus(`Note créée : ${path}`);
      await openDoc(path);
    } catch (e) { setError((e as Error).message); }
  };

  const newFolder = async () => {
    const name = prompt('Nom du dossier :');
    if (!name) return;
    try { await apiPost('/api/docs/mkdir', { vault, path: name }); setStatus(`Dossier créé : ${name}`); void refreshRoot(); }
    catch (e) { setError((e as Error).message); }
  };

  const renameDoc = async () => {
    if (!current) return;
    const name = prompt('Nouveau nom :', current.path);
    if (!name || name === current.path) return;
    try { await apiPost('/api/docs/rename', { vault, from: current.path, to: name }); setStatus('Renommé.'); await openDoc(name); }
    catch (e) { setError((e as Error).message); }
  };

  const deleteDoc = async () => {
    if (!current || !confirm(`Envoyer « ${current.path} » à la corbeille ?`)) return;
    try { await apiPost('/api/docs/delete', { vault, path: current.path }); setCurrent(null); setDraft(''); setStatus('Note dans la corbeille (récupérable).'); void refreshRoot(); }
    catch (e) { setError((e as Error).message); }
  };

  const openTrash = async () => {
    try { const t = await apiGet<{ entries: DocNode[] }>(`/api/docs/trash?vault=${vault}`); setTrash(t.entries); setShowTrash(true); }
    catch (e) { setError((e as Error).message); }
  };

  const restore = async (path: string) => {
    try { const r = await apiPost<{ ok: boolean; path: string }>('/api/docs/restore', { vault, path }); setStatus(`Restauré : ${r.path}`); setShowTrash(false); void refreshRoot(); }
    catch (e) { setError((e as Error).message); }
  };

  const search = async () => {
    if (query.trim().length < 2) return;
    try { const r = await apiPost<{ matches: { path: string; excerpt: string; score: number }[] }>('/api/docs/search', { vault, query }); setResults(r.matches); }
    catch (e) { setError((e as Error).message); }
  };

  const openJournal = async () => { await openDoc((await apiGet<DocContent>(`/api/docs/journal?vault=${vault}`)).path); };

  const openLink = (target: string) => {
    const base = current ? dirOf(current.path) : '';
    const rel = target.endsWith('.md') ? target : `${target}.md`;
    const path = rel.startsWith('/') ? rel.slice(1) : (base ? `${base}/${rel}` : rel);
    void openDoc(path);
  };

  const renderTree = (nodes: DocNode[] | undefined, depth: number): React.ReactNode =>
    (nodes ?? []).map((n) => (
      <div key={n.path} style={{ marginLeft: depth * 14 }}>
        {n.type === 'dir' ? (
          <>
            <button className="treebtn" onClick={() => void toggleDir(n.path)}>▸ {n.name}/</button>
            {openDirs[n.path] !== undefined && renderTree(openDirs[n.path], depth + 1)}
          </>
        ) : (
          <button className={`treebtn ${current?.path === n.path ? 'active' : ''}`} onClick={() => void openDoc(n.path)}>📄 {n.name}</button>
        )}
      </div>
    ));

  const mountVault = async () => {
    try {
      await apiPost('/api/vaults/mount', { path: mountPath.trim(), name: mountName.trim() || undefined, mode: mountRw ? 'read-write' : 'read-only' });
      setStatus(`Coffre monté (${mountRw ? 'lecture-écriture' : 'lecture seule'}) : ${mountPath.trim()}`);
      setMountPath(''); setMountName(''); setShowMount(false);
      void refreshRoot();
    } catch (e) { setError((e as Error).message); }
  };

  const readonly = vaults.find((v) => v.id === vault)?.mode !== 'read-write';
  const activeVault = vaults.find((v) => v.id === vault);

  const rescan = async () => {
    if (!vault) return;
    try {
      const r = await apiPost<{ added: string[]; modified: string[]; removed: string[]; files: number; scannedAt: string }>(`/api/vaults/${vault}/scan`, {});
      setStatus(`Index mis à jour : ${r.files} fichiers (+${r.added.length} / ~${r.modified.length} / -${r.removed.length}) · ${new Date(r.scannedAt).toLocaleString('fr-FR')}`);
      void refreshRoot();
    } catch (e) { setError((e as Error).message); }
  };

  const setAsDefault = async (id: string) => {
    try {
      await apiPost('/api/vaults/default', { id });
      setVault(id);
      void refreshRoot();
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <div>
      <h1>Memory</h1>
      <div className="row" style={{ marginBottom: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <strong>Coffre :</strong>
        <select value={vault} onChange={(e) => { setVault(e.target.value); setCurrent(null); setResults(null); }}>
          {vaults.map((v) => <option key={v.id} value={v.id}>{v.name} {v.mode === 'read-only' ? '(lecture seule)' : ''}</option>)}
        </select>
        <button onClick={() => setShowMount(!showMount)}>+ Monter un coffre</button>
        {vault !== 'memory' && <button onClick={async () => { await apiPost('/api/vaults/unmount', { id: vault }); setVault('memory'); }}>Démonter</button>}
        {vault !== 'memory' && <button onClick={() => void setAsDefault(vault)}>{defaultVault === vault ? 'Coffre par défaut ✓' : 'Définir par défaut'}</button>}
        {readonly && <span className="badge planned">lecture seule</span>}
        {activeVault && (
          <span className={`badge ${activeVault.available ? 'active' : 'planned'}`}>
            {activeVault.available ? 'montage disponible' : 'montage indisponible — index local conservé'}
          </span>
        )}
        {activeVault && activeVault.files > 0 && (
          <span className="muted">index : {activeVault.files} fichiers{activeVault.scannedAt ? ` · dernière indexation ${new Date(activeVault.scannedAt).toLocaleString('fr-FR')}` : ''}</span>
        )}
        <button onClick={() => void rescan()}>Réindexer</button>
      </div>
      {showMount && (
        <div className="panel" style={{ marginBottom: 10 }}>
          <strong>Monter un coffre existant (originaux jamais modifiés, lecture seule par défaut)</strong>
          <div className="row" style={{ marginTop: 6 }}>
            <input placeholder="Chemin absolu du coffre…" value={mountPath} onChange={(e) => setMountPath(e.target.value)} style={{ minWidth: 280 }} />
            <input placeholder="Nom (optionnel)" value={mountName} onChange={(e) => setMountName(e.target.value)} />
            <label className="muted"><input type="checkbox" checked={mountRw} onChange={(e) => setMountRw(e.target.checked)} /> lecture-écriture</label>
            <button className="primary" onClick={() => void mountVault()}>Monter</button>
          </div>
        </div>
      )}
      <div className="row" style={{ marginBottom: 10, flexWrap: 'wrap' }}>
        <button onClick={() => void newNote()}>+ Note</button>
        <button onClick={() => void newFolder()}>+ Dossier</button>
        <button onClick={() => void openJournal()}>Journal du jour</button>
        <button onClick={() => void openTrash()}>Corbeille</button>
        <input placeholder="Rechercher…" value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void search(); }} style={{ minWidth: 200 }} />
        <button onClick={() => void search()}>Rechercher</button>
      </div>
      {error && <p className="error">{error}</p>}
      {status && <p className="muted">{status}</p>}
      {conflict && (
        <p className="planned-note">{conflict}
          <button onClick={() => void openDoc(current!.path)} style={{ marginLeft: 8 }}>Recharger la version serveur</button>
        </p>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 14, alignItems: 'start' }}>
        <div className="panel" style={{ maxHeight: '70vh', overflow: 'auto' }}>
          <strong>Explorateur</strong>
          {renderTree(openDirs[''], 0)}
          {recent.length > 0 && (
            <>
              <hr />
              <strong>Récents</strong>
              {recent.slice(0, 10).map((r) => (
                <div key={r}><button className="treebtn" onClick={() => void openDoc(r)}>🕘 {r}</button></div>
              ))}
            </>
          )}
        </div>
        <div className="panel" style={{ minHeight: 300 }}>
          {showTrash ? (
            <>
              <h2>Corbeille</h2>
              {trash.length === 0 && <p className="muted">Corbeille vide.</p>}
              {trash.map((t) => (
                <div key={t.path} className="row" style={{ alignItems: 'center' }}>
                  <span>🗑 {t.path}</span>
                  <button onClick={() => void restore(t.path)}>Restaurer</button>
                </div>
              ))}
              <button onClick={() => setShowTrash(false)}>Retour</button>
            </>
          ) : results ? (
            <>
              <h2>Résultats pour « {query} »</h2>
              {results.length === 0 && <p className="muted">Aucun résultat.</p>}
              {results.map((r) => (
                <div key={r.path} className="panel" style={{ marginBottom: 8 }}>
                  <button className="linklike" onClick={() => { setResults(null); void openDoc(r.path); }}>{r.path}</button>
                  <p className="muted">{r.excerpt}</p>
                </div>
              ))}
              <button onClick={() => setResults(null)}>Retour</button>
            </>
          ) : current ? (
            <>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{current.path}</strong>
                <span>
                  <button className={mode === 'edit' ? 'primary' : ''} onClick={() => setMode('edit')}>Éditer</button>
                  <button className={mode === 'preview' ? 'primary' : ''} onClick={() => setMode('preview')}>Aperçu</button>
                </span>
              </div>
              {current.tags.length > 0 && (
                <p className="muted">{current.tags.map((t) => <span key={t} className="badge active" style={{ marginRight: 4 }}>#{t}</span>)}</p>
              )}
              {current.links.length > 0 && (
                <p className="muted">Liens : {current.links.map((l) => <button key={l} className="linklike" onClick={() => openLink(l)}>[[{l}]]</button>)}</p>
              )}
              {backlinks.length > 0 && (
                <p className="muted">Backlinks : {backlinks.map((l) => <button key={l} className="linklike" onClick={() => openLink(l)}>[[{l}]]</button>)}</p>
              )}
              {mode === 'edit' ? (
                <textarea className="doc-editor" value={draft} onChange={(e) => setDraft(e.target.value)}
                  style={{ width: '100%', minHeight: '50vh', marginTop: 8 }} spellCheck={false} />
              ) : (
                <div style={{ marginTop: 8 }}>{renderMarkdown(draft, openLink, dirOf(current.path), vault)}</div>
              )}
              <div className="row" style={{ marginTop: 8 }}>
                <button className="primary" onClick={() => void save()} disabled={draft === current.content || readonly}>Enregistrer</button>
                <button onClick={() => void renameDoc()} disabled={readonly}>Renommer</button>
                <button onClick={() => void deleteDoc()} disabled={readonly}>Corbeille</button>
                <span className="muted">SHA256 {current.sha256.slice(0, 12)}… · écriture atomique + versionnée</span>
              </div>
            </>
          ) : (
            <p className="muted">Sélectionne une note dans l'explorateur, crée-en une, ou ouvre le journal du jour.</p>
          )}
        </div>
      </div>
    </div>
  );
}
