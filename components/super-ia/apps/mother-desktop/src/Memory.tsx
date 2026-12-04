// V08+V19 — Mother Memory : espace documentaire du cockpit (coffre local, Markdown).
// V19 DOCUMENT FIRST : le document occupe toute la hauteur utile ; barre latérale
// rétractable, explorateur redimensionnable, sommaire/propriétés escamotables,
// 3 modes (LECTURE / ÉDITION / CONCENTRATION), onglets, historique ←/→,
// préférences persistées en localStorage.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiPost, apiPut } from './api';
import { classifyDocPath } from '../../../dist/web/doc-class.js';
import { SaveController, type SaveTransportResult } from '../../../dist/web/save-controller.js';
import Reader from './Reader';
import Writer from './Writer';
import { loadPrefs, savePrefs, setConcentration, type UiPrefs } from './ui';

interface Vault { id: string; name: string; root: string; mode: string; available: boolean; files: number; scannedAt: string; isDefault: boolean }
interface DocNode { name: string; path: string; type: 'file' | 'dir'; size: number; mtime: string }
interface DocContent {
  path: string; content: string; sha256: string; mtime: string;
  frontmatter: Record<string, string>; tags: string[]; links: string[];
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
  // Référence unique de contenu confirmé (chargé à l'ouverture, puis chaque
  // écriture réussie) tenue par le SaveController ; mirror React pour l'UI.
  const [savedContent, setSavedContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState<string | null>(null);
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
  const [favorites, setFavorites] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [autosave, setAutosave] = useState(false);
  const defaultApplied = useRef(false);

  // Contrôleur de sauvegarde unique : bouton principal, bouton du Writer,
  // Ctrl+S/Cmd+S et autosave passent tous par ce parcours.
  const ctrlRef = useRef<SaveController | null>(null);
  if (!ctrlRef.current) {
    ctrlRef.current = new SaveController(
      { put: (v, path, content, baseSha256) => apiPut<SaveTransportResult>('/api/docs/file', { vault: v, path, content, baseSha256 }) },
      (ev) => {
        if (ev.type === 'busy') setSaving(ev.saving);
        else if (ev.type === 'saved') {
          setSavedContent(ev.content);
          setCurrent((c) => (c && c.path === ev.path ? { ...c, sha256: ev.sha256 } : c));
          setConflict(null);
          setStatus(`Enregistré · ${ev.sha256.slice(0, 12)}`);
        } else if (ev.type === 'conflict') {
          setConflict(`Conflit : le fichier a changé sur le serveur (SHA256 ${ev.currentSha256?.slice(0, 12)}…). Recharge la version serveur ou écrase.`);
        } else if (ev.type === 'error') {
          setError(ev.message);
        }
      },
    );
  }
  const ctrl = ctrlRef.current;

  // V19 — préférences d'affichage + onglets + historique de navigation
  const [prefs, setPrefs] = useState<UiPrefs>(loadPrefs);
  const [tabs, setTabs] = useState<string[]>([]);
  const [navHist, setNavHist] = useState<string[]>([]);
  const [navIdx, setNavIdx] = useState(-1);
  const updatePrefs = (p: Partial<UiPrefs>) => setPrefs((prev) => { const next = { ...prev, ...p }; savePrefs(next); return next; });
  const concentration = prefs.mode === 'concentration';

  useEffect(() => { setConcentration(concentration); return () => setConcentration(false); }, [concentration]);

  const setMode = (m: 'lecture' | 'edition' | 'concentration') => {
    if (m === 'concentration') updatePrefs({ mode: 'concentration', prevMode: prefs.mode === 'concentration' ? prefs.prevMode : prefs.mode });
    else updatePrefs({ mode: m, prevMode: m });
  };

  // V19 — raccourcis clavier : Alt+1/2/3 = modes, Ctrl+Alt+C = concentration, Échap = sortir
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.altKey && !typing && (e.key === '1' || e.key === '2' || e.key === '3')) {
        e.preventDefault();
        setMode(e.key === '1' ? 'lecture' : e.key === '2' ? 'edition' : 'concentration');
      } else if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setMode(concentration ? prefs.prevMode : 'concentration');
      } else if (e.key === 'Escape' && concentration) {
        setMode(prefs.prevMode);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [concentration, prefs.prevMode]);

  const refreshRoot = useCallback(async () => {
    try {
      const [tree, rec, v, fav, hist] = await Promise.all([
        apiGet<{ entries: DocNode[] }>(`/api/docs/tree?vault=${vault}&path=`),
        apiGet<{ recent: string[] }>(`/api/docs/recent?vault=${vault}`),
        apiGet<{ vaults: Vault[]; defaultVault: string | null }>('/api/vaults'),
        apiGet<{ favorites: string[] }>(`/api/reading/favorites?vault=${vault}`).catch(() => ({ favorites: [] as string[] })),
        apiGet<{ history: string[] }>(`/api/reading/history?vault=${vault}`).catch(() => ({ history: [] as string[] })),
      ]);
      setRoot(tree.entries);
      setOpenDirs((d) => ({ ...d, '': tree.entries }));
      setRecent(rec.recent);
      setFavorites(fav.favorites);
      setHistory(hist.history);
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

  // V19 : deep-link ?doc=chemin/note.md pour ouvrir directement un document
  // (attend que le coffre par défaut soit connu pour cibler le bon vault)
  const docParamApplied = useRef(false);
  useEffect(() => {
    if (docParamApplied.current) return;
    const d = new URLSearchParams(window.location.search).get('doc');
    if (d && vaults.length > 0 && vault === (defaultVault ?? 'memory')) {
      docParamApplied.current = true;
      void openDoc(d);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vault, defaultVault, vaults.length]);

  const toggleDir = async (path: string) => {
    if (openDirs[path] !== undefined) { setOpenDirs((d) => ({ ...d, [path]: undefined })); return; }
    try {
      const tree = await apiGet<{ entries: DocNode[] }>(`/api/docs/tree?vault=${vault}&path=${encodeURIComponent(path)}`);
      setOpenDirs((d) => ({ ...d, [path]: tree.entries }));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };

  const openDoc = async (path: string, nav = true) => {
    try {
      const doc = await apiGet<DocContent>(`/api/docs/file?vault=${vault}&path=${encodeURIComponent(path)}`);
      ctrl.open(vault, path, doc.content, doc.sha256);
      setCurrent(doc); setDraft(doc.content); setSavedContent(doc.content); setConflict(null); setResults(null);
      apiGet<{ backlinks: string[] }>(`/api/docs/backlinks?vault=${vault}&path=${encodeURIComponent(path)}`).then((b) => setBacklinks(b.backlinks)).catch(() => setBacklinks([]));
      setError('');
      setTabs((t) => (t.includes(path) ? t : [...t, path]));
      if (nav) {
        setNavHist((h) => [...h.slice(0, navIdx + 1), path]);
        setNavIdx((i) => i + 1);
      }
      void refreshRoot();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };

  const closeTab = (path: string) => {
    setTabs((t) => {
      const next = t.filter((x) => x !== path);
      if (current?.path === path) {
        const fallback = next[next.length - 1];
        if (fallback) void openDoc(fallback, false); else { ctrl.invalidate(); setCurrent(null); setDraft(''); setSavedContent(''); }
      }
      return next;
    });
  };

  const navGo = (dir: -1 | 1) => {
    const idx = navIdx + dir;
    if (idx >= 0 && idx < navHist.length) { setNavIdx(idx); void openDoc(navHist[idx], false); }
  };

  // Parcours de sauvegarde unique (bouton, Writer, Ctrl+S/Cmd+S, autosave).
  // Le mode lecture seule ne part jamais, même au clavier. Sur 409 ou erreur
  // réseau, le brouillon reste disponible et l'échec reste visible.
  const save = async () => {
    if (!current || readonly) return;
    const outcome = await ctrl.save(vault, current.path, draft);
    if (outcome === 'saved') void refreshRoot();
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
    try { await apiPost('/api/docs/delete', { vault, path: current.path }); ctrl.invalidate(); setCurrent(null); setDraft(''); setSavedContent(''); setStatus('Note dans la corbeille (récupérable).'); void refreshRoot(); }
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
    (nodes ?? []).map((n) => {
      // MCM-PSSI-02 LOT 3 : badge de classification (ordinaire / privé / credential)
      const cls = classifyDocPath(n.path);
      const badge = cls === 'private' ? ' 🔒' : cls === 'credential' ? ' ⛔' : '';
      return (
      <div key={n.path} style={{ marginLeft: depth * 14 }}>
        {n.type === 'dir' ? (
          <>
            <button className="treebtn" onClick={() => void toggleDir(n.path)}>▸ {n.name}/{badge}</button>
            {openDirs[n.path] !== undefined && renderTree(openDirs[n.path], depth + 1)}
          </>
        ) : (
          <button className={`treebtn ${current?.path === n.path ? 'active' : ''}`} onClick={() => void openDoc(n.path)}>📄 {n.name}{badge}</button>
        )}
      </div>
      );
    });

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

  // V19 — redimensionnement de l'explorateur par glisser-déposer
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const onMove = (ev: MouseEvent) => updatePrefs({ explorerW: Math.min(480, Math.max(160, ev.clientX)) });
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };
  const startSplit = (e: React.MouseEvent) => {
    e.preventDefault();
    const onMove = (ev: MouseEvent) => {
      const el = document.getElementById('edit-split');
      if (!el) return;
      const r = el.getBoundingClientRect();
      updatePrefs({ split: Math.min(80, Math.max(20, ((ev.clientX - r.left) / r.width) * 100)) });
    };
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const showExplorer = prefs.explorerOpen && !concentration;
  const crumb = current ? current.path : (activeVault?.name ?? vault);

  return (
    <div className="mem">
      {/* V19 — barre compacte unique : fil d'Ariane + coffre + actions */}
      <div className="mem-topbar">
        <span className="crumb" title={crumb}>▸ {crumb}</span>
        <select value={vault} onChange={(e) => { ctrl.invalidate(); setVault(e.target.value); setCurrent(null); setDraft(''); setSavedContent(''); setResults(null); setConflict(null); }}>
          {vaults.map((v) => <option key={v.id} value={v.id}>{v.name} {v.mode === 'read-only' ? '(RO)' : ''}</option>)}
        </select>
        {readonly && <span className="badge planned">lecture seule</span>}
        <button onClick={() => setShowMount(!showMount)}>+ Coffre</button>
        {vault !== 'memory' && <button onClick={async () => { await apiPost('/api/vaults/unmount', { id: vault }); setVault('memory'); }}>Démonter</button>}
        {vault !== 'memory' && <button onClick={() => void setAsDefault(vault)}>{defaultVault === vault ? '★ défaut' : 'Définir défaut'}</button>}
        <span className="spacer" />
        <input placeholder="Rechercher…" value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void search(); }} style={{ minWidth: 150 }} />
        <button onClick={() => void search()}>⌕</button>
        <button onClick={() => void newNote()}>+ Note</button>
        <button onClick={() => void newFolder()}>+ Dossier</button>
        <button onClick={() => void openJournal()}>Journal</button>
        <button onClick={() => void openTrash()}>Corbeille</button>
        <button onClick={() => void rescan()}>Réindexer</button>
      </div>
      {showMount && (
        <div className="panel" style={{ padding: 8 }}>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <input placeholder="Chemin absolu du coffre…" value={mountPath} onChange={(e) => setMountPath(e.target.value)} style={{ minWidth: 240 }} />
            <input placeholder="Nom (optionnel)" value={mountName} onChange={(e) => setMountName(e.target.value)} />
            <label className="muted"><input type="checkbox" checked={mountRw} onChange={(e) => setMountRw(e.target.checked)} style={{ width: 'auto' }} /> RW</label>
            <button className="primary" onClick={() => void mountVault()}>Monter</button>
          </div>
        </div>
      )}

      {/* V19 — onglets des documents ouverts + historique ←/→ */}
      <div className="mem-tabs">
        {tabs.map((t) => (
          <button key={t} className={`mem-tab ${current?.path === t ? 'active' : ''}`} onClick={() => void openDoc(t, false)} title={t}>
            {t.split('/').pop()}<span className="x" onClick={(e) => { e.stopPropagation(); closeTab(t); }}>×</span>
          </button>
        ))}
        <span className="mem-navbtns">
          <button onClick={() => navGo(-1)} disabled={navIdx <= 0} title="Précédent (Alt+←)">←</button>
          <button onClick={() => navGo(1)} disabled={navIdx >= navHist.length - 1} title="Suivant (Alt+→)">→</button>
        </span>
      </div>

      {/* V19 — barre de modes compacte */}
      <div className="mem-modebar">
        {(['lecture', 'edition', 'concentration'] as const).map((m) => (
          <button key={m} className={prefs.mode === m ? 'active' : ''} onClick={() => setMode(m)}
            title={m === 'lecture' ? 'Alt+1' : m === 'edition' ? 'Alt+2' : 'Ctrl+Alt+C'}>
            {m === 'lecture' ? '◧ Lecture' : m === 'edition' ? '✎ Édition' : '⛶ Concentration'}
          </button>
        ))}
        {prefs.mode === 'lecture' && current && (
          <>
            <select value={prefs.readWidth} onChange={(e) => updatePrefs({ readWidth: e.target.value === 'full' ? 'full' : Number(e.target.value) })} title="Largeur de lecture">
              <option value={720}>720 px</option><option value={960}>960 px</option><option value={1200}>1200 px</option><option value="full">pleine largeur</option>
            </select>
            <input type="range" min={13} max={22} value={prefs.fontSize} onChange={(e) => updatePrefs({ fontSize: Number(e.target.value) })} style={{ width: 90 }} title={`Taille du texte : ${prefs.fontSize}px`} />
            <span className="muted">{prefs.fontSize}px</span>
            <button className={prefs.tocOpen ? 'active' : ''} onClick={() => updatePrefs({ tocOpen: !prefs.tocOpen })}>Sommaire</button>
          </>
        )}
        {prefs.mode === 'edition' && current && (
          <>
            <button className={prefs.preview ? 'active' : ''} onClick={() => updatePrefs({ preview: !prefs.preview })}>Aperçu</button>
            <label className="muted"><input type="checkbox" checked={autosave} onChange={() => setAutosave(!autosave)} disabled={readonly} style={{ width: 'auto' }} /> autosave</label>
          </>
        )}
        {current && (
          <>
            <span className="spacer" style={{ flex: 1 }} />
            <button className={prefs.propsOpen ? 'active' : ''} onClick={() => updatePrefs({ propsOpen: !prefs.propsOpen })}>Propriétés</button>
            <button className="primary" onClick={() => void save()} disabled={draft === savedContent || readonly || saving}>Enregistrer</button>
            <button onClick={() => void renameDoc()} disabled={readonly}>Renommer</button>
            <button onClick={() => void deleteDoc()} disabled={readonly}>Corbeille</button>
            <span className="muted">SHA256 {current.sha256.slice(0, 12)}…</span>
          </>
        )}
      </div>

      {error && <p className="error">{error}</p>}
      {status && <p className="muted" style={{ fontSize: 11, margin: 0 }}>{status}</p>}
      {conflict && (
        <p className="planned-note">{conflict}
          <button onClick={() => void openDoc(current!.path)} style={{ marginLeft: 8 }}>Recharger la version serveur</button>
        </p>
      )}

      <div className="mem-body">
        {/* Explorateur redimensionnable + escamotable */}
        {showExplorer && (
          <>
            <aside className="explorer" style={{ width: prefs.explorerW }}>
              <h3>Explorateur <button className="linklike" style={{ float: 'right' }} onClick={() => updatePrefs({ explorerOpen: false })}>✕</button></h3>
              {renderTree(openDirs[''], 0)}
              {favorites.length > 0 && (<><h3>Favoris</h3>{favorites.slice(0, 10).map((r) => (
                <div key={r}><button className="treebtn" onClick={() => void openDoc(r)}>★ {r.split('/').pop()}</button></div>))}</>)}
              {history.length > 0 && (<><h3>Historique</h3>{history.slice(0, 10).map((r) => (
                <div key={r}><button className="treebtn" onClick={() => void openDoc(r)}>🕘 {r.split('/').pop()}</button></div>))}</>)}
              {recent.length > 0 && (<><h3>Récents</h3>{recent.slice(0, 10).map((r) => (
                <div key={r}><button className="treebtn" onClick={() => void openDoc(r)}>🕘 {r.split('/').pop()}</button></div>))}</>)}
            </aside>
            <div className="resizer" onMouseDown={startResize} title="Redimensionner l'explorateur" />
          </>
        )}
        {!showExplorer && !concentration && (
          <button className="linklike" style={{ flex: 'none', writingMode: 'vertical-rl', padding: '8px 2px', borderRight: '1px solid var(--line)' }} onClick={() => updatePrefs({ explorerOpen: true })}>☰</button>
        )}

        {/* Zone document : toute la hauteur restante, défilement indépendant */}
        <section className="docarea">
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
              {/* Propriétés escamotables (masquées en concentration) */}
              {prefs.propsOpen && !concentration && (current.tags.length > 0 || current.links.length > 0 || backlinks.length > 0) && (
                <div className="props">
                  {current.tags.map((t) => <span key={t} className="badge active" style={{ marginRight: 4 }}>#{t}</span>)}
                  {current.links.length > 0 && <span>Liens : {current.links.map((l) => <button key={l} className="linklike" onClick={() => openLink(l)}>[[{l}]]</button>)}</span>}
                  {backlinks.length > 0 && <span> · Backlinks : {backlinks.map((l) => <button key={l} className="linklike" onClick={() => openLink(l)}>[[{l}]]</button>)}</span>}
                </div>
              )}
              {(prefs.mode === 'concentration' ? prefs.prevMode : prefs.mode) === 'lecture' ? (
                <Reader doc={{ path: current.path, content: draft }} vault={vault} onLink={openLink}
                  width={concentration ? 'full' : prefs.readWidth} fontSize={prefs.fontSize}
                  tocOpen={!concentration && prefs.tocOpen} onToggleToc={() => updatePrefs({ tocOpen: !prefs.tocOpen })} />
              ) : (prefs.mode === 'edition' || prefs.mode === 'concentration') && prefs.preview && !concentration ? (
                <div className="edit-split" id="edit-split">
                  <div className="edit-pane" style={{ width: `${prefs.split}%` }}>
                    <Writer value={draft} onChange={setDraft} onSave={() => void save()} savedValue={savedContent} readonly={readonly}
                      autosave={autosave} onToggleAutosave={() => setAutosave(!autosave)} />
                  </div>
                  <div className="resizer" onMouseDown={startSplit} />
                  <div className="edit-pane" style={{ flex: 1 }}>
                    <Reader doc={{ path: current.path, content: draft }} vault={vault} onLink={openLink} width="full" fontSize={prefs.fontSize} tocOpen={false} />
                  </div>
                </div>
              ) : (
                <Writer value={draft} onChange={setDraft} onSave={() => void save()} savedValue={savedContent} readonly={readonly}
                  autosave={autosave} onToggleAutosave={() => setAutosave(!autosave)} />
              )}
            </>
          ) : (
            <div className="panel" style={{ maxWidth: 520, margin: '48px auto', textAlign: 'center', padding: 24 }}>
              <div style={{ fontSize: 34, marginBottom: 8 }}>🗒</div>
              <strong>Aucune note ouverte</strong>
              <p className="muted">Sélectionnez une note dans l'explorateur, ou commencez ici :</p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button className="primary" onClick={() => void newNote()}>+ Nouvelle note</button>
                <button onClick={() => void openJournal()}>Journal du jour</button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
