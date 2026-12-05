// FLEET UI 01 — Vue principale de gestion des machines (Mother Connect + NOVPN).
// Données réelles uniquement (/api/fleet/overview + /api/connect/*). Aucun texte fictif.
// États distincts : connectée (heartbeat), authentifiée (certificat vérifié), approuvée,
// disponible pour le calcul (en ligne + approuvée + non révoquée + worker NOVPN connecté).
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from './api';

interface Machine {
  id: string; self: boolean; online: boolean; approved: boolean; revoked: boolean;
  authenticated: boolean; computeReady: boolean;
  ip?: string; os?: string; labels: string[]; agentVersion: string;
  fingerprint?: string; lastHeartbeat: string | null;
  capabilities: Record<string, unknown>; resources: Record<string, unknown>;
  novpn?: { nodeId: string; connected: boolean; lastSeen: string | null };
}
interface Overview {
  self: { id: string; fingerprint: string };
  machines: Machine[];
  coordinator: { reachable: boolean; url: string };
  generatedAt: string;
}
interface Invitation { token: string; createdAt: string; expiresAt: string; used: boolean; usedBy: string | null; label: string }

function fmtBytes(v: unknown): string {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const u = ['o', 'Ko', 'Mo', 'Go', 'To'];
  let i = 0; let x = n;
  while (x >= 1024 && i < u.length - 1) { x /= 1024; i++; }
  return `${x.toFixed(x >= 100 ? 0 : 1)} ${u[i]}`;
}

/** Icône déduite des données réelles remontées (jamais devinée). */
function machineIcon(m: Machine): string {
  const caps = m.capabilities ?? {};
  const gpu = String(caps.gpu ?? '');
  const threads = Number(caps.threads ?? (m.resources as Record<string, unknown>)?.cpuCores ?? 0);
  if (threads >= 32 || /RTX|Xeon/i.test(gpu) || /xeon/i.test(String((m.resources as Record<string, unknown>)?.cpuModel ?? ''))) return '🗄️'; // serveur
  if (/iGPU|Radeon [0-9]+M/i.test(gpu)) return '💻'; // portable (iGPU intégrée)
  return '🖥️'; // fixe
}

/** État réel : hors ligne (heartbeat périmé) ; dégradé = approuvée mais worker NOVPN ou heartbeat dégradé ; sinon connectée. */
function connState(m: Machine): 'offline' | 'degraded' | 'online' {
  if (m.revoked) return 'offline';
  if (!m.online) return 'offline';
  if (m.approved && m.novpn && !m.novpn.connected) return 'degraded';
  return 'online';
}

function StateChips({ m }: { m: Machine }) {
  const cs = connState(m);
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
      <span className={`badge ${cs === 'online' ? 'ok' : cs === 'degraded' ? 'planned' : 'err'}`}>{cs === 'online' ? 'CONNECTÉE' : cs === 'degraded' ? 'DÉGRADÉE' : 'HORS LIGNE'}</span>
      <span className={`badge ${m.authenticated ? 'ok' : 'err'}`}>AUTHENTIFIÉE</span>
      <span className={`badge ${m.approved ? 'ok' : 'planned'}`}>{m.approved ? 'APPROUVÉE' : 'EN ATTENTE'}</span>
      {m.revoked && <span className="badge err">RÉVOQUÉE</span>}
      <span className={`badge ${m.computeReady ? 'ok' : 'planned'}`}>{m.computeReady ? 'CALCUL OK' : 'CALCUL INDISPONIBLE'}</span>
    </div>
  );
}

export default function ConnectSpace({ onNavigate }: { onNavigate?: (s: string) => void }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [selected, setSelected] = useState<Machine | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [createdToken, setCreatedToken] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const reload = useCallback(async () => {
    try {
      const [ov, inv] = await Promise.all([
        apiGet<Overview>('/api/fleet/overview'),
        apiGet<{ invitations: Invitation[] }>('/api/connect/invitations'),
      ]);
      setOverview(ov);
      setInvitations(inv.invitations);
      setSelected((cur) => (cur ? (ov.machines.find((m) => m.id === cur.id && m.fingerprint === cur.fingerprint) ?? cur) : null));
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, []);

  // Actualisation automatique sans rechargement (5 s).
  useEffect(() => {
    void reload();
    const t = setInterval(() => void reload(), 5_000);
    return () => clearInterval(t);
  }, [reload]);

  const createInvitation = async () => {
    try {
      const r = await apiPost<{ invitation: { token: string; expiresAt: string } }>('/api/connect/invitations', { label: newLabel, ttlMs: 600_000 });
      setCreatedToken(r.invitation.token);
      setStatus('Invitation créée (10 min, usage unique) — à remettre hors bande à l\'opérateur de la machine.');
      setNewLabel('');
      void reload();
    } catch (e) { setError((e as Error).message); }
  };

  const act = async (id: string, action: 'approve' | 'revoke') => {
    try {
      await apiPost(`/api/connect/machines/${encodeURIComponent(id)}/${action}`, {});
      setStatus(`${action === 'approve' ? 'Approuvée' : 'Révoquée'} : ${id}`);
      void reload();
    } catch (e) { setError((e as Error).message); }
  };

  const machines = overview?.machines ?? [];
  // Actives = non révoquées ; historique replié = révoquées (identités annulées, selftests).
  const active = machines.filter((m) => !m.revoked);
  const history = machines.filter((m) => m.revoked);
  const online = active.filter((m) => m.online).length;
  const offline = active.length - online;

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <h1 style={{ margin: 0 }}>Machines</h1>
          <span className="badge ok">{online} en ligne</span>
          <span className="badge err">{offline} hors ligne</span>
        </div>
        <div className="row" style={{ gap: 10 }}>
          {onNavigate && <button onClick={() => onNavigate('fleet')}>Resource Center →</button>}
          <details style={{ position: 'relative' }}>
            <summary className="primary" style={{ cursor: 'pointer', padding: '4px 10px', borderRadius: 6 }}>+ Ajouter une machine</summary>
            <div className="panel" style={{ position: 'absolute', right: 0, zIndex: 10, minWidth: 320, marginTop: 6 }}>
              <div className="row" style={{ gap: 6 }}>
                <input placeholder="Libellé (ex. ThinkPad)" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} style={{ minWidth: 180 }} />
                <button className="primary" onClick={() => void createInvitation()}>Créer l'invitation</button>
              </div>
              {createdToken && <p className="muted" style={{ marginTop: 6, fontSize: 11 }}>Jeton (hors bande) : <code>{createdToken}</code></p>}
              <details style={{ marginTop: 6 }}>
                <summary className="muted" style={{ fontSize: 11 }}>Invitations récentes</summary>
                {invitations.slice(0, 6).map((i) => (
                  <p key={i.token} className="muted" style={{ fontSize: 11, margin: '2px 0' }}>{i.label || '(sans libellé)'} — {i.used ? `utilisée par ${i.usedBy ?? '?'}` : 'active'} — expire {i.expiresAt.slice(11, 19)}</p>
                ))}
              </details>
            </div>
          </details>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {status && <p className="muted">{status}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12, marginTop: 10 }}>
        {active.map((m) => {
          return (
            <button key={m.id + (m.fingerprint ?? '')} className="panel" style={{ textAlign: 'left', cursor: 'pointer', border: selected?.fingerprint === m.fingerprint ? '1px solid var(--green)' : undefined }} onClick={() => setSelected(m)}>
              <div className="row" style={{ alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 26 }}>{machineIcon(m)}</span>
                <div style={{ flex: 1 }}>
                  <strong>{m.labels.find((l) => l !== 'self') ?? m.id}</strong>
                  {m.self && <span className="badge planned" style={{ marginLeft: 6 }}>LOCAL</span>}
                  <p className="muted" style={{ margin: '2px 0', fontSize: 12 }}>{m.ip ?? '—'} · {m.os ?? '—'}</p>
                </div>
                <span className={`badge ${connState(m) === 'online' ? 'ok' : connState(m) === 'degraded' ? 'planned' : 'err'}`}>{connState(m) === 'online' ? '●' : connState(m) === 'degraded' ? '◐' : '○'}</span>
              </div>
              <p className="muted" style={{ fontSize: 11, margin: '6px 0 0' }}>
                {m.os ?? '—'}{m.ip ? ` · ${m.ip}` : ''} · {connState(m) === 'online' ? 'connectée' : connState(m) === 'degraded' ? 'dégradée' : 'hors ligne'}
                {m.computeReady ? ' · calcul OK' : ''}
              </p>
            </button>
          );
        })}
      </div>

      {history.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary className="muted" style={{ fontSize: 12 }}>Historique — identités révoquées et tests ({history.length})</summary>
          {history.map((m) => (
            <p key={m.id + (m.fingerprint ?? '')} className="muted" style={{ fontSize: 11, margin: '4px 0' }}>
              {m.labels.join(', ') || m.id} · {m.id} · empreinte {(m.fingerprint ?? '').slice(0, 16)}… · révoquée
            </p>
          ))}
        </details>
      )}

      {selected && (
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>Détails — {selected.labels.find((l) => l !== 'self') ?? selected.id}</strong>
            <button onClick={() => setSelected(null)}>✕</button>
          </div>
          <StateChips m={selected} />
          <div className="row" style={{ gap: 16, flexWrap: 'wrap', marginTop: 8, fontSize: 12 }}>
            <div>
              <p className="muted" style={{ margin: '2px 0' }}>Adresse : {selected.ip ?? '—'}</p>
              <p className="muted" style={{ margin: '2px 0' }}>OS : {selected.os ?? '—'}</p>
              <p className="muted" style={{ margin: '2px 0' }}>Rôle : {selected.labels.join(', ') || '—'}</p>
              <p className="muted" style={{ margin: '2px 0' }}>Agent : {selected.agentVersion}</p>
              <p className="muted" style={{ margin: '2px 0' }}>Dernier heartbeat : {selected.lastHeartbeat ? new Date(selected.lastHeartbeat).toLocaleTimeString('fr-FR') : 'jamais'}</p>
              <p className="muted" style={{ margin: '2px 0' }}>Worker NOVPN : {selected.novpn ? `${selected.novpn.nodeId} — ${selected.novpn.connected ? 'connecté' : 'déconnecté'}` : 'non appairé NOVPN'}</p>
            </div>
            <div>
              <strong style={{ fontSize: 12 }}>Capacités de partage</strong>
              <p className="muted" style={{ margin: '2px 0', fontSize: 12 }}>{Object.keys(selected.capabilities).filter((k) => ['ping', 'ai.chat', 'ollama.chat', 'file.transfer'].includes(k)).join(', ') || 'aucune'}</p>
              <strong style={{ fontSize: 12 }}>Ressources</strong>
              <p className="muted" style={{ margin: '2px 0', fontSize: 12 }}>
                CPU {String((selected.resources as Record<string, unknown>).cpuModel ?? selected.capabilities.cpu ?? '—')} ({(selected.resources as Record<string, unknown>).cpuCores ?? selected.capabilities.threads ?? '—'} cœurs)
                {' '}· RAM {fmtBytes((selected.resources as Record<string, unknown>).ramTotalBytes ?? (selected.capabilities.ramMiB ? Number(selected.capabilities.ramMiB) * 1048576 : NaN))}
                {' '}· GPU {String(selected.capabilities.gpu ?? '—')}
                {selected.capabilities.vramMiB ? ` (${fmtBytes(Number(selected.capabilities.vramMiB) * 1048576)})` : ''}
              </p>
              {Array.isArray((selected.resources as Record<string, unknown>).aiModelsLocal) && (selected.resources as Record<string, unknown>).aiModelsLocal.length > 0 && (
                <p className="muted" style={{ margin: '2px 0', fontSize: 12 }}>Modèles IA : {((selected.resources as Record<string, unknown>).aiModelsLocal as string[]).join(', ')}</p>
              )}
            </div>
          </div>
          <details style={{ marginTop: 10 }}>
            <summary className="muted" style={{ fontSize: 11 }}>Diagnostics, certificat et paramètres avancés</summary>
            <p className="muted" style={{ fontSize: 11, margin: '6px 0' }}>Empreinte SHA256 : <code>{selected.fingerprint}</code></p>
            <details style={{ marginTop: 4 }}>
              <summary className="muted" style={{ fontSize: 11 }}>Certificat d'identité (public)</summary>
              <pre className="muted" style={{ fontSize: 10, maxHeight: 120, overflow: 'auto' }}>{selected.self ? overview?.self.fingerprint : ''}</pre>
            </details>
            <div className="row" style={{ marginTop: 8 }}>
              {!selected.self && !selected.approved && !selected.revoked && <button onClick={() => void act(selected.id, 'approve')}>Approuver</button>}
              {!selected.self && !selected.revoked && <button onClick={() => void act(selected.id, 'revoke')}>Révoquer</button>}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
