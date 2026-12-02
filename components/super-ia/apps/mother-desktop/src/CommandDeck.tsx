import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost } from './api';
import { derivePresence, intensityFor, type PresenceMode, type PresenceSnapshot } from './presence';
import { PresenceIndicator, StatusDot, Sparkline, Gauge } from './vector/Nostromo';
import type { Health, ModuleInventory } from './api';
import { loadConnectionConfig } from './connection';

/**
 * NOSTROMO-01 LOT 5 — Mother Command Deck : page d'entrée recentrée.
 * Reprendre · Rechercher · Créer · Communiquer avec Mother · Ateliers.
 * Indicateur vectoriel d'état (données backend réelles uniquement). Aucun faux indicateur.
 */

type RecentDoc = string;
interface DeckProps {
  health: Health | null;
  inventory: ModuleInventory | null;
  onNavigate: (space: string) => void;
  onOpenDoc: (path: string) => void;
}

interface Command { id: string; label: string; hint: string; run: () => void }

export default function CommandDeck({ health, inventory, onNavigate, onOpenDoc }: DeckProps) {
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [presence, setPresence] = useState<PresenceSnapshot | null>(null);
  const [recent, setRecent] = useState<RecentDoc[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string; kind: string; updatedAt: string }[]>([]);
  const [connections, setConnections] = useState<{ machines: number } | null>(null);
  const [ollama, setOllama] = useState<boolean | undefined>(undefined);
  const [load, setLoad] = useState<number[]>([]);
  const [sysInfo, setSysInfo] = useState<{ version?: string; gitSha?: string | null; installMode?: string; runtime?: { node: string; uptimeSec: number }; ollama?: { reachable: boolean; models?: string[] } } | null>(null);
  const [presenceMode, setPresenceMode] = useState<import('./presence').PresenceMode>((localStorage.getItem('mother-presence-mode') as import('./presence').PresenceMode) || 'discret');
  // NETWORK-05B : badge de mode de connexion (LOCAL same-origin / DISTANT HTTPS).
  const [connMode] = useState(() => loadConnectionConfig().mode);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIdx, setPaletteIdx] = useState(0);

  const refresh = useCallback(() => {
    apiGet<{ recent?: unknown }>('/api/docs/recent?limit=10').then((r) => setRecent(Array.isArray(r.recent) ? r.recent.map((x) => (typeof x === 'string' ? x : String((x as { path?: string }).path ?? ''))) : [])).catch(() => {});
    apiGet<{ projects: typeof projects }>('/api/creative-lab/projects').then((r) => setProjects(r.projects.slice(0, 8))).catch(() => {});
    apiGet<{ machines: unknown }>('/api/connect/status').then((r) => setConnections({ machines: Array.isArray(r.machines) ? r.machines.length : Number(r.machines) || 0 })).catch(() => {});
    apiGet<{ ollama?: { reachable: boolean; models?: string[] }; cpu?: { loadavg: number[] }; mother?: { version: string; gitSha: string | null; installMode: string }; runtime?: { node: string; uptimeSec: number } }>('/api/system/overview').then((r) => {
      setOllama(r.ollama?.reachable);
      setSysInfo({ version: r.mother?.version, gitSha: r.mother?.gitSha, installMode: r.mother?.installMode, runtime: r.runtime, ollama: r.ollama });
      if (r.cpu?.loadavg) setLoad((l) => [...l.slice(-59), r.cpu.loadavg[0] / (navigator.hardwareConcurrency || 8)]);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 15000);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    setPresence(derivePresence(health, inventory?.modules ?? null, ollama));
  }, [health, inventory, ollama]);

  const commands: Command[] = useMemo(() => [
    { id: 'chat', label: 'Communiquer avec Mother', hint: 'Chat IA local', run: () => onNavigate('chat') },
    { id: 'search', label: 'Rechercher dans le coffre', hint: 'Memory → recherche globale', run: () => onNavigate('memory') },
    { id: 'create', label: 'Créer un document', hint: 'Memory → nouveau', run: () => onNavigate('memory') },
    { id: 'resume', label: 'Reprendre le dernier document', hint: recent[0] ?? 'aucun', run: () => recent[0] && onOpenDoc(recent[0]) },
    { id: 'photo', label: 'Photo Lab', hint: 'développer un RAW', run: () => onNavigate('photo') },
    { id: 'darkroom', label: 'Darkroom', hint: 'pellicules', run: () => onNavigate('darkroom') },
    { id: 'creative', label: 'Creative Lab', hint: 'projets', run: () => onNavigate('creative') },
    { id: 'sonic', label: 'Sonic Studio', hint: 'Strudel', run: () => onNavigate('sonic') },
    { id: 'watch', label: 'Watch', hint: 'veille', run: () => onNavigate('watch') },
    { id: 'system', label: 'System / Machines', hint: 'diagnostics détaillés', run: () => onNavigate('system') },
    { id: 'diag', label: 'Diagnostics', hint: 'mesures réelles', run: () => onNavigate('home') },
  ], [onNavigate, recent, onOpenDoc]);

  const filtered = commands.filter((c) => (c.label + ' ' + c.hint).toLowerCase().includes(paletteQuery.toLowerCase()));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); setPaletteQuery(''); setPaletteIdx(0); }
      if (e.key === 'Escape') setPaletteOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const send = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true); setError('');
    try {
      await apiPost('/api/chat', { model: '', messages: [{ role: 'user', content: prompt.trim() }], maxTokens: 256 });
      onNavigate('chat');
    } catch (e) { setError(String((e as Error).message || e)); } finally { setBusy(false); setPrompt(''); }
  };

  return (
    <div>
      <div className="row" style={{ alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>MOTHER</h1>
        {presence && <PresenceIndicator state={presence.state} label={presence.label} intensity={intensityFor('neutre', presenceMode)} mode={presenceMode} />}
        <span className="muted" style={{ fontSize: 11 }}>{presence?.detail}</span>
        <select
          value={presenceMode}
          onChange={(e) => { const m = e.target.value as import('./presence').PresenceMode; setPresenceMode(m); localStorage.setItem('mother-presence-mode', m); }}
          style={{ fontSize: 10 }}
          aria-label="Mode de présence"
          title="Mode de présence : immersif / discret / statique / silence"
        >
          <option value="immersif">immersif</option><option value="discret">discret</option><option value="statique">statique</option><option value="silence">silence</option>
        </select>
        <span className={`badge ${connMode === 'distant' ? 'planned' : 'active'}`} title="Mode de connexion (Settings)">{connMode === 'distant' ? 'DISTANT' : 'LOCAL'}</span>
        <span style={{ marginLeft: 'auto' }} className="muted"><Sparkline data={load} width={90} height={22} label="charge" /></span>
      </div>

      <div className="panel" style={{ marginBottom: 12 }}>
        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
          <textarea
            rows={2}
            style={{ flex: 1, fontSize: 15, padding: 10 }}
            placeholder="Communiquer avec Mother… (Entrée)"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
            aria-label="Message à Mother"
          />
          <button className="primary" style={{ padding: '10px 18px', fontSize: 15 }} disabled={busy || !prompt.trim()} onClick={() => void send()}>Envoyer ⏎</button>
        </div>
        {error && <p className="error">{error}</p>}
        <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          <button onClick={() => recent[0] && onOpenDoc(recent[0])}>▶ Reprendre{recent[0] ? ` (${recent[0].split('/').pop()?.slice(0, 24)})` : ''}</button>
          <button onClick={() => onNavigate('memory')}>⌕ Rechercher</button>
          <button onClick={() => onNavigate('memory')}>✎ Créer</button>
          <button onClick={() => setPaletteOpen(true)}>⌘ Ateliers / commandes (Ctrl+K)</button>
        </div>
      </div>

      <div className="grid">
        <div className="panel">
          <h2>Derniers documents</h2>
          {recent.length === 0 && <p className="muted">Aucun document récent.</p>}
          {recent.map((d) => (
            <div key={d}><button className="linklike" onClick={() => onOpenDoc(d)}>📄 {d.split('/').pop()}</button></div>
          ))}
        </div>
        <div className="panel">
          <h2>Derniers projets</h2>
          {projects.length === 0 && <p className="muted">Aucun projet Creative Lab.</p>}
          {projects.map((p) => (
            <div key={p.id}><button className="linklike" onClick={() => onNavigate('creative')}>📁 {p.name} ({p.kind})</button></div>
          ))}
        </div>
        <div className="panel">
          <h2>État des connexions</h2>
          <div className="row" style={{ gap: 12, alignItems: 'center' }}>
            <StatusDot state={health?.ok ? 'nominal' : 'offline'} label={health?.ok ? 'MOTHER EN LIGNE' : 'HORS LIGNE'} />
            <StatusDot state={ollama ? 'nominal' : 'warning'} label={ollama ? 'OLLAMA OK' : 'OLLAMA KO'} />
            <span className="muted" style={{ fontSize: 11 }}>Machines appairées : {connections?.machines ?? '—'}</span>
          </div>
          <div style={{ marginTop: 8 }}>
            <Gauge value={(load.length ? load[load.length - 1] : 0)} label="charge CPU (1 min / cœurs)" />
          </div>
          <p className="muted" style={{ fontSize: 11, marginTop: 8 }}>Diagnostics détaillés → espace <button className="linklike" onClick={() => onNavigate('home')}>Diagnostics</button>.</p>
        </div>
      </div>

      {sysInfo && (
        <div className="panel" style={{ marginTop: 12, fontSize: 11 }}>
          <span className="muted">SYSTÈME · </span>
          v{sysInfo.version}{sysInfo.gitSha ? ` · ${sysInfo.gitSha.slice(0, 8)}` : ` · ${sysInfo.installMode ?? ''}`}
          {sysInfo.runtime && <span className="muted"> · Node {sysInfo.runtime.node} · uptime {Math.floor(sysInfo.runtime.uptimeSec / 3600)} h</span>}
          {sysInfo.ollama && <span className="muted"> · {sysInfo.ollama.reachable ? `${sysInfo.ollama.models?.length ?? 0} modèles locaux` : 'Ollama KO'}</span>}
        </div>
      )}

      {paletteOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '12vh', zIndex: 50 }}
          onClick={() => setPaletteOpen(false)}>
          <div className="panel" style={{ width: 520, maxWidth: '92vw' }} onClick={(e) => e.stopPropagation()}>
            <input autoFocus placeholder="Commande…" value={paletteQuery} aria-label="Palette de commandes"
              onChange={(e) => { setPaletteQuery(e.target.value); setPaletteIdx(0); }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setPaletteIdx((i) => Math.min(i + 1, filtered.length - 1)); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setPaletteIdx((i) => Math.max(i - 1, 0)); }
                if (e.key === 'Enter' && filtered[paletteIdx]) { setPaletteOpen(false); filtered[paletteIdx].run(); }
              }} style={{ width: '100%', marginBottom: 8 }} />
            {filtered.map((c, i) => (
              <div key={c.id} style={{ padding: '6px 8px', background: i === paletteIdx ? 'var(--circuit)' : 'transparent', cursor: 'pointer', borderRadius: 3 }}
                onMouseEnter={() => setPaletteIdx(i)}
                onClick={() => { setPaletteOpen(false); c.run(); }}>
                <strong>{c.label}</strong> <span className="muted" style={{ fontSize: 11 }}>— {c.hint}</span>
              </div>
            ))}
            {filtered.length === 0 && <p className="muted">Aucune commande.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
