import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost, chatStream, setBearerToken, type Health, type ModuleInventory, type ModelsResponse, type NodesResponse } from './api';
import MemorySpace from './Memory';
import PhotoLabSpace from './PhotoLab';
import WatchSpace from './Watch';
import ConnectSpace from './Connect';
import GraphSpace from './Graph';
import LibrarySpace from './Library';
import CanvasSpace, { parseCanvasJson, parseExcalidrawMd } from './Canvas';

type Space = 'home' | 'chat' | 'memory' | 'graph' | 'library' | 'canvas' | 'projects' | 'watch' | 'sonic' | 'quant' | 'engineering' | 'link' | 'system' | 'photo' | 'darkroom' | 'creative' | 'assets' | 'settings';

const SPACES: { id: Space; label: string; module?: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'chat', label: 'Chat Mother', module: 'chat' },
  { id: 'memory', label: 'Memory', module: 'mother-memory' },
  { id: 'graph', label: 'Graphe', module: 'mother-memory' },
  { id: 'library', label: 'Library', module: 'mother-memory' },
  { id: 'canvas', label: 'Canvas', module: 'mother-memory' },
  { id: 'projects', label: 'Projects' },
  { id: 'watch', label: 'Watch', module: 'mother-watch' },
  { id: 'sonic', label: 'Sonic Studio', module: 'sonic' },
  { id: 'quant', label: 'Quant Studio', module: 'quant-core' },
  { id: 'engineering', label: 'Engineering' },
  { id: 'link', label: 'Mother Link', module: 'mother-link' },
  { id: 'system', label: 'System', module: 'mother-connect' },
  { id: 'photo', label: 'Photo Lab', module: 'photo-lab' },
  { id: 'darkroom', label: 'Darkroom', module: 'darkroom' },
  { id: 'creative', label: 'Creative Lab', module: 'creative-lab' },
  { id: 'assets', label: 'Asset Store', module: 'asset-store' },
  { id: 'settings', label: 'Settings' },
];

// Graphe/Library : lit le coffre par défaut pour cibler le coffre réel.
function GraphWrapper() {
  const [vault, setVault] = useState('memory');
  useEffect(() => {
    apiGet<{ defaultVault: string | null; vaults: { id: string }[] }>('/api/vaults').then((v) => {
      if (v.defaultVault && v.vaults.some((x) => x.id === v.defaultVault)) setVault(v.defaultVault);
    }).catch(() => {});
  }, []);
  return <GraphSpace vault={vault} onOpen={() => { /* navigation gérée dans Memory */ }} />;
}

function LibraryWrapper() {
  const [vault, setVault] = useState('memory');
  useEffect(() => {
    apiGet<{ defaultVault: string | null; vaults: { id: string }[] }>('/api/vaults').then((v) => {
      if (v.defaultVault && v.vaults.some((x) => x.id === v.defaultVault)) setVault(v.defaultVault);
    }).catch(() => {});
  }, []);
  return <LibrarySpace vault={vault} onOpenDoc={() => { /* ouvrir dans Memory */ }} />;
}

// Canvas : liste les dessins du coffre réel (lecture seule) + création dans le coffre de travail.
function CanvasWrapper() {
  const [vault, setVault] = useState('memory');
  const [drawings, setDrawings] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [readonly, setReadonly] = useState(true);
  useEffect(() => {
    apiGet<{ defaultVault: string | null; vaults: { id: string }[] }>('/api/vaults').then((v) => {
      if (v.defaultVault && v.vaults.some((x) => x.id === v.defaultVault)) setVault(v.defaultVault);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    apiGet<{ resources: { path: string; kind: string }[] }>(`/api/vaults/${vault}/library`)
      .then((r) => setDrawings(r.resources.filter((x) => x.kind === 'dessin').map((x) => x.path)))
      .catch(() => {});
  }, [vault]);
  if (current) return <CanvasSpace vault={readonly ? vault : 'memory'} path={current} readonly={readonly} />;
  return (
    <div>
      <h1>Canvas</h1>
      <p className="muted">Dessins du coffre (lecture seule — les originaux Drive ne sont jamais modifiés) :</p>
      {drawings.map((d) => (
        <div key={d}><button className="linklike" onClick={() => { setCurrent(d); setReadonly(true); }}>🎨 {d}</button></div>
      ))}
      {drawings.length === 0 && <p className="muted">Aucun dessin (.canvas / .excalidraw.md) dans ce coffre.</p>}
      <hr />
      <button className="primary" onClick={async () => {
        const name = prompt('Nom du nouveau dessin (coffre de travail memory) :', 'Dessin ' + new Date().toISOString().slice(0, 10) + '.canvas');
        if (!name) return;
        const p = name.endsWith('.canvas') ? name : name + '.canvas';
        await apiPost('/api/docs/file', { vault: 'memory', path: p, content: JSON.stringify({ nodes: [], edges: [] }) });
        setCurrent(p); setReadonly(false);
      }}>+ Nouveau dessin (coffre de travail)</button>
      <button onClick={() => setCurrent(null)} style={{ marginLeft: 8 }}>Retour à la liste</button>
    </div>
  );
}

function moduleState(inventory: ModuleInventory | null, moduleId: string | undefined): string {
  if (!moduleId) return 'active';
  if (moduleId === 'planned') return 'planned';
  const m = inventory?.modules.find((x) => x.id === moduleId);
  return m?.state ?? 'unknown';
}

// Sonic Studio autonome (V4) servi par le cockpit via /sonic, iframe sandboxée (sans Obsidian).
function SonicSpace() {
  return (
    <div>
      <h1>Sonic Studio</h1>
      <p className="muted">Moteur Strudel V4 autonome, servi localement par Mother (route <code>/sonic</code>), iframe sandboxée, aucune ressource externe.</p>
      <iframe
        src="/sonic"
        title="Sonic Studio"
        sandbox="allow-scripts allow-same-origin allow-forms"
        style={{ width: '100%', height: '76vh', border: '1px solid rgba(120,200,150,0.25)', borderRadius: 6, background: '#0b0f0c' }}
      />
    </div>
  );
}

// V14 — Asset Store : originaux immuables SHA256 (backend local SSD), recherche,
// import de fichiers locaux. Aucun contenu personnel transmis ailleurs.
interface AssetDescriptor {
  id: string; logicalPath: string; size: number; mime: string; sha256: string;
  createdAt: string; metadata: Record<string, unknown>; tags: string[]; project?: string;
}

function AssetSpace() {
  const [assets, setAssets] = useState<AssetDescriptor[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    apiGet<{ assets: AssetDescriptor[] }>('/api/assets').then((r) => setAssets(r.assets)).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(() => { load(); }, [load]);
  const search = async () => {
    try { setError(''); const r = await apiGet<{ assets: AssetDescriptor[] }>(`/api/assets/search?q=${encodeURIComponent(q)}`); setAssets(r.assets); }
    catch (e) { setError(String((e as Error).message || e)); }
  };
  const importFile = async (file: File) => {
    setBusy(true); setError('');
    try {
      const buf = await file.arrayBuffer();
      let bin = ''; const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const d = await apiPost<AssetDescriptor>('/api/assets/import', {
        logicalPath: `imports/${file.name}`, contentBase64: btoa(bin), mime: file.type || 'application/octet-stream',
        tags: ['import'], source: 'mother-desktop',
      });
      setAssets((prev) => [d, ...prev.filter((a) => a.id !== d.id)]);
    } catch (e) { setError(String((e as Error).message || e)); } finally { setBusy(false); }
  };
  const total = assets.reduce((n, a) => n + a.size, 0);
  return (
    <div>
      <h1>Asset Store</h1>
      <p className="muted">Originaux immuables adressés par SHA256 — backend local SSD, hors du coffre documentaire. {assets.length} asset(s), {(total / 1048576).toFixed(2)} Mo.</p>
      {error && <p className="error">Erreur réelle : {error}</p>}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input placeholder="Rechercher (chemin, tag, projet)…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void search()} style={{ flex: 1 }} />
        <button onClick={() => void search()}>Rechercher</button>
        <button onClick={load}>↻ Actualiser</button>
        <label className="button-like" style={{ opacity: busy ? 0.6 : 1 }}>
          Importer un fichier…
          <input type="file" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
        </label>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><th style={{ textAlign: 'left' }}>Chemin logique</th><th>Type</th><th>Taille</th><th>SHA256</th><th>Tags</th><th>Projet</th></tr></thead>
        <tbody>
          {assets.map((a) => (
            <tr key={a.id}>
              <td>{a.logicalPath}</td><td>{a.mime}</td><td>{a.size}</td>
              <td><code title={a.sha256}>{a.sha256.slice(0, 12)}…</code></td>
              <td>{a.tags.join(', ')}</td><td>{a.project ?? '—'}</td>
            </tr>
          ))}
          {!assets.length && <tr><td colSpan={6} className="muted">Aucun asset. Importez un fichier local (test synthétique).</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function Planned({ label, state }: { label: string; state: string }) {
  return (
    <div>
      <h1>{label}</h1>
      <p className="planned-note">Module en état « {state} » — aucune fonctionnalité simulée. Disponible dans une mission ultérieure (voir ROADMAP-MOTHER-V2.md).</p>
    </div>
  );
}

function Home({ health, inventory, onReload }: { health: Health | null; inventory: ModuleInventory | null; onReload: () => void }) {
  return (
    <div>
      <h1>Home</h1>
      <p className="muted">MU-TH-UR 6001 · cockpit autonome Mother OS V2 · inférence 100 % locale</p>
      <div className="grid">
        <div className="panel">
          <h2>Santé du serveur</h2>
          {health ? (
            <p><span className={`badge ${health.ok ? 'ok' : 'err'}`}>{health.ok ? 'EN LIGNE' : 'HORS LIGNE'}</span> <span className="badge active">localOnly</span></p>
          ) : <p className="error">/healthz indisponible</p>}
          <button onClick={onReload}>↻ Actualiser</button>
        </div>
        <div className="panel">
          <h2>Modules ({inventory?.modules.length ?? '…'})</h2>
          <table>
            <thead><tr><th>Module</th><th>Version</th><th>État</th><th>Santé</th></tr></thead>
            <tbody>
              {inventory?.modules.map((m) => (
                <tr key={m.id}>
                  <td>{m.id}</td><td className="muted">{m.version}</td>
                  <td><span className={`badge ${m.state}`}>{m.state}</span></td>
                  <td className={m.health.ok ? '' : 'error'}>{m.health.ok ? 'ok' : m.health.detail ?? 'ko'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ChatSpace() {
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [log, setLog] = useState<{ role: string; text: string; meta?: string }[]>([]);
  const [abort, setAbort] = useState<AbortController | null>(null);

  const loadModels = useCallback(async () => {
    try {
      const data = await apiGet<ModelsResponse>('/api/chat/models');
      const names = data.models.map((m) => m.name);
      setModels(names);
      setModel((cur) => cur || names[0] || '');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => { void loadModels(); }, [loadModels]);

  const send = useCallback(async () => {
    if (!prompt.trim() || busy) return;
    const question = prompt.trim();
    setPrompt(''); setError(''); setBusy(true);
    const controller = new AbortController();
    setAbort(controller);
    setLog((l) => [...l, { role: 'user', text: question }, { role: 'assistant', text: '', meta: 'en cours…' }]);
    try {
      await chatStream(
        { model, messages: [{ role: 'user', content: question }] },
        (ev) => {
          setLog((l) => {
            const copy = [...l];
            const last = copy[copy.length - 1];
            if (ev.type === 'delta' && typeof ev.text === 'string') last.text += ev.text;
            else if (ev.type === 'done') last.meta = `terminé · ${ev.model ?? model}`;
            else if (ev.type === 'error') last.meta = 'erreur';
            else if (ev.type === 'status' && typeof ev.message === 'string') last.meta = ev.message;
            return copy;
          });
        },
        controller.signal,
      );
    } catch (e) {
      if (controller.signal.aborted) setLog((l) => [...l.slice(0, -1), { role: 'assistant', text: '(interrompu)', meta: 'annulé' }]);
      else setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false); setAbort(null);
    }
  }, [prompt, busy, model]);

  return (
    <div>
      <h1>Chat Mother</h1>
      <div className="row" style={{ marginBottom: 12 }}>
        <select value={model} onChange={(e) => setModel(e.target.value)} style={{ maxWidth: 320 }}>
          {models.length === 0 && <option value="">Aucun modèle disponible</option>}
          {models.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <button onClick={() => void loadModels()}>↻ Modèles</button>
        {abort && <button onClick={() => abort.abort()}>■ Stop</button>}
      </div>
      <div className="messages">
        {log.length === 0 && <p className="muted">Conversation locale. Les réponses proviennent exclusivement d'un modèle local.</p>}
        {log.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.meta && <span className="meta">{m.meta}</span>}
            {m.text}
          </div>
        ))}
      </div>
      <div className="row">
        <textarea
          value={prompt}
          placeholder="Écris ton message… (Entrée pour envoyer, Maj+Entrée pour un saut de ligne)"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <button className="primary" disabled={busy || !prompt.trim()} onClick={() => void send()}>Envoyer</button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function LinkSpace() {
  const [nodes, setNodes] = useState<NodesResponse | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    apiGet<NodesResponse>('/api/ai/nodes').then(setNodes).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  return (
    <div>
      <h1>Mother Link</h1>
      {error && <p className="error">{error}</p>}
      <div className="panel">
        <h2>Inventaire des nœuds</h2>
        <pre className="muted" style={{ overflow: 'auto' }}>{nodes ? JSON.stringify(nodes, null, 2) : 'Chargement…'}</pre>
      </div>
    </div>
  );
}

function SettingsSpace() {
  const [tokenInput, setTokenInput] = useState('');
  const [saved, setSaved] = useState(false);
  return (
    <div>
      <h1>Settings</h1>
      <div className="panel" style={{ maxWidth: 520 }}>
        <h2>Authentification</h2>
        <p className="muted">En accès loopback ({window.location.host}), aucun jeton n'est requis. Sur l'entrée LAN (8765), saisis le jeton Bearer : il reste en mémoire vive uniquement, jamais dans localStorage ni dans le bundle.</p>
        <div className="row">
          <input type="password" placeholder="Bearer token (LAN uniquement)" value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} />
          <button onClick={() => { setBearerToken(tokenInput); setSaved(true); setTokenInput(''); }}>Appliquer</button>
        </div>
        {saved && <p className="muted">Jeton appliqué pour cette session (mémoire uniquement).</p>}
      </div>
    </div>
  );
}

export default function App() {
  const [space, setSpace] = useState<Space>('home');
  const [health, setHealth] = useState<Health | null>(null);
  const [inventory, setInventory] = useState<ModuleInventory | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const [h, inv] = await Promise.all([apiGet<Health>('/healthz'), apiGet<ModuleInventory>('/api/modules')]);
      setHealth(h); setInventory(inv); setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const states = useMemo(() => inventory, [inventory]);
  const current = SPACES.find((s) => s.id === space)!;
  const currentState = moduleState(states, current.module);

  return (
    <>
      <aside className="side">
        <div className="brand">MOTHER <span>//</span> OS</div>
        <nav className="nav">
          {SPACES.map((s) => (
            <button key={s.id} className={s.id === space ? 'active' : ''} onClick={() => setSpace(s.id)}>
              <span className={`dot ${moduleState(states, s.module) === 'planned' ? 'planned' : 'on'}`} />
              {s.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="content">
        {error && <p className="error">Erreur réelle : {error}</p>}
        {space === 'home' && <Home health={health} inventory={inventory} onReload={() => void reload()} />}
        {/* V07C : ChatSpace reste monté (caché) pour conserver la conversation pendant la navigation. */}
        {moduleState(states, 'chat') === 'active' && (
          <div style={{ display: space === 'chat' ? 'block' : 'none' }}><ChatSpace /></div>
        )}
        {space === 'chat' && currentState !== 'active' && <Planned label="Chat Mother" state={currentState} />}
        {space === 'memory' && currentState === 'active' && <MemorySpace />}
        {space === 'memory' && currentState !== 'active' && <Planned label="Memory" state={currentState} />}
        {space === 'graph' && currentState === 'active' && <GraphWrapper />}
        {space === 'graph' && currentState !== 'active' && <Planned label="Graphe" state={currentState} />}
        {space === 'library' && currentState === 'active' && <LibraryWrapper />}
        {space === 'library' && currentState !== 'active' && <Planned label="Library" state={currentState} />}
        {space === 'canvas' && currentState === 'active' && <CanvasWrapper />}
        {space === 'canvas' && currentState !== 'active' && <Planned label="Canvas" state={currentState} />}
        {space === 'sonic' && <SonicSpace />}
        {space === 'assets' && currentState === 'active' && <AssetSpace />}
        {space === 'assets' && currentState !== 'active' && <Planned label="Asset Store" state={currentState} />}
        {space === 'photo' && currentState === 'active' && <PhotoLabSpace />}
        {space === 'photo' && currentState !== 'active' && <Planned label="Photo Lab" state={currentState} />}
        {space === 'watch' && currentState === 'active' && <WatchSpace />}
        {space === 'watch' && currentState !== 'active' && <Planned label="Watch" state={currentState} />}
        {space === 'link' && currentState === 'active' && <LinkSpace />}
        {space === 'system' && currentState === 'active' && <ConnectSpace />}
        {space === 'system' && currentState !== 'active' && <Planned label="System" state={currentState} />}
        {space === 'settings' && <SettingsSpace />}
        {!['home', 'chat', 'link', 'settings', 'memory', 'watch', 'system', 'graph', 'library', 'canvas', 'sonic', 'assets', 'photo'].includes(space) && <Planned label={current.label} state={currentState} />}
      </main>
    </>
  );
}
