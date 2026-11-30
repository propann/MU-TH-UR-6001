// V06B — Mother Connect : supervision réelle des machines appairées (aucune télémétrie fictive).
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from './api';

interface Machine {
  id: string; fingerprint: string; approved: boolean; revoked: boolean;
  agentVersion: string; capabilities: Record<string, unknown>; lastHeartbeat: string | null;
  online: boolean; lastSeenAgoMs: number | null; labels: string[];
}
interface Invitation { token: string; createdAt: string; expiresAt: string; used: boolean; usedBy: string | null; label: string }

export default function ConnectSpace() {
  const [identity, setIdentity] = useState<{ id: string; fingerprint: string } | null>(null);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [newLabel, setNewLabel] = useState('');
  const [createdToken, setCreatedToken] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const [st, inv] = await Promise.all([
        apiGet<{ identity: { id: string; fingerprint: string }; machines: Machine[] }>('/api/connect/status'),
        apiGet<{ invitations: Invitation[] }>('/api/connect/invitations'),
      ]);
      setIdentity(st.identity);
      setMachines(st.machines);
      setInvitations(inv.invitations);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const createInvitation = async () => {
    try {
      const r = await apiPost<{ invitation: { token: string; expiresAt: string } }>('/api/connect/invitations', { label: newLabel, ttlMs: 600_000 });
      setCreatedToken(r.invitation.token);
      setStatus(`Invitation créée (expire ${r.invitation.expiresAt.slice(11, 19)}, usage unique). À remettre à l'opérateur de la machine.`);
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

  return (
    <div>
      <h1>System / Mother Connect</h1>
      {identity && (
        <div className="panel" style={{ marginBottom: 12 }}>
          <strong>Identité de cette machine</strong>
          <p className="muted">id : {identity.id} · empreinte SHA256 : <code>{identity.fingerprint.slice(0, 24)}…</code></p>
          <p className="muted">La clé privée ne quitte jamais cette machine (stockée 0600, jamais transmise).</p>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      {status && <p className="muted">{status}</p>}

      <div className="panel" style={{ marginBottom: 12 }}>
        <strong>Appairage</strong>
        <div className="row" style={{ marginTop: 6 }}>
          <input placeholder="Libellé (ex. ThinkPad)" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} style={{ minWidth: 200 }} />
          <button className="primary" onClick={() => void createInvitation()}>Créer une invitation (10 min, usage unique)</button>
        </div>
        {createdToken && (
          <p className="muted" style={{ marginTop: 6 }}>Jeton d'invitation à transmettre hors bande : <code>{createdToken}</code></p>
        )}
        <details style={{ marginTop: 6 }}>
          <summary className="muted">Invitations récentes</summary>
          {invitations.slice(0, 8).map((i) => (
            <p key={i.token} className="muted" style={{ fontSize: 11 }}>{i.label || '(sans libellé)'} — {i.used ? `utilisée par ${i.usedBy ?? '?'}` : 'active'} — expire {i.expiresAt.slice(11, 19)}</p>
          ))}
        </details>
      </div>

      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <strong>Machines enregistrées ({machines.length})</strong>
          <button onClick={() => void reload()}>↻ Actualiser</button>
        </div>
        {machines.length === 0 && <p className="muted" style={{ marginTop: 8 }}>Aucune machine appairée. Crée une invitation pour commencer.</p>}
        {machines.map((m) => (
          <div key={m.id} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
            <div className="row" style={{ alignItems: 'center', gap: 10 }}>
              <span className={`badge ${m.online ? 'ok' : 'err'}`}>{m.online ? 'EN LIGNE' : 'HORS LIGNE'}</span>
              <strong>{m.id}</strong>
              {m.revoked && <span className="badge err">RÉVOQUÉE</span>}
              {!m.approved && !m.revoked && <span className="badge planned">EN ATTENTE</span>}
              <span className="muted" style={{ fontSize: 11 }}>agent {m.agentVersion} · empreinte {m.fingerprint.slice(0, 16)}…</span>
            </div>
            <p className="muted" style={{ fontSize: 11, margin: '4px 0' }}>
              dernier heartbeat : {m.lastHeartbeat ? new Date(m.lastHeartbeat).toLocaleTimeString('fr-FR') : 'jamais'}
              {' '}· capacités : {Object.keys(m.capabilities).length ? JSON.stringify(m.capabilities) : 'non remontées'}
            </p>
            <div className="row">
              {!m.approved && <button onClick={() => void act(m.id, 'approve')}>Approuver</button>}
              {!m.revoked && <button onClick={() => void act(m.id, 'revoke')}>Révoquer</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
