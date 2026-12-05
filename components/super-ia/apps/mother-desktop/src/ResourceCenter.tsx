// RESOURCE CENTER 01 — Flotte NOVPN : machines réelles, ressources réelles, tâches, transferts.
// Réutilise les composants/panels existants (panel, row, badge). Aucune donnée fictive :
// tout vient de /api/fleet/* (registre Mother Connect + coordinateur NOVPN).
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiPost } from './api';

interface Machine {
  id: string; self: boolean; online: boolean; approved: boolean; revoked: boolean;
  labels: string[]; agentVersion: string; fingerprint?: string; lastHeartbeat: string | null;
  capabilities: Record<string, unknown>; resources: Record<string, unknown>;
}
interface Task {
  id: string; type: string; target: string; status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
  done: boolean; cancelled: boolean; error?: string; result?: string;
}
interface Overview {
  self: { id: string; fingerprint: string };
  machines: Machine[];
  coordinator: { reachable: boolean; url: string };
  generatedAt: string;
}

function fmtBytes(v: unknown): string {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const units = ['o', 'Ko', 'Mo', 'Go', 'To'];
  let i = 0;
  let x = n;
  while (x >= 1024 && i < units.length - 1) { x /= 1024; i++; }
  return `${x.toFixed(x >= 100 ? 0 : 1)} ${units[i]}`;
}

function ResourceLine({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="row" style={{ justifyContent: 'space-between', fontSize: 12 }}>
      <span className="muted">{label}</span>
      <span>{value}</span>
    </div>
  );
}

export default function ResourceCenterSpace() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  // Sélection de la machine exécutrice (cible) : vide = n'importe quel nœud capable.
  const [target, setTarget] = useState('');
  const [taskType, setTaskType] = useState<'ping' | 'ai.chat'>('ping');
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState('qwen3:8b');
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    try {
      const [ov, tk] = await Promise.all([
        apiGet<Overview>('/api/fleet/overview'),
        apiGet<{ tasks: Task[] }>('/api/fleet/tasks'),
      ]);
      setOverview(ov);
      setTasks(tk.tasks);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, []);

  useEffect(() => {
    void reload();
    const t = setInterval(() => void reload(), 10_000);
    return () => clearInterval(t);
  }, [reload]);

  const runnable = (overview?.machines ?? []).filter((m) => m.approved && !m.revoked);

  const submitTask = async () => {
    try {
      setStatus(''); setError('');
      const payload = taskType === 'ai.chat'
        ? { engine: 'ollama', model, prompt: prompt || 'ping', system: 'Exécution via Resource Center.' }
        : {};
      const r = await apiPost<{ task: Task }>('/api/fleet/tasks', { type: taskType, target: target || undefined, payload });
      setStatus(`Tâche ${r.task.id} envoyée (cible : ${r.task.target || 'nœud capable quelconque'})`);
      setPrompt('');
      void reload();
    } catch (e) { setError((e as Error).message); }
  };

  const cancelTask = async (id: string) => {
    try {
      await apiPost(`/api/fleet/tasks/${encodeURIComponent(id)}/cancel`, {});
      setStatus(`Annulation demandée : ${id}`);
      void reload();
    } catch (e) { setError((e as Error).message); }
  };

  const sendFile = async () => {
    if (!file) return;
    try {
      setStatus(''); setError('');
      if (file.size > 64 * 1024 * 1024) { setError('Fichier > 64 Mo refusé.'); return; }
      const buf = await file.arrayBuffer();
      let bin = '';
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const content = btoa(bin);
      const r = await apiPost<{ task: Task }>('/api/fleet/transfer', { target: target || undefined, name: file.name, content });
      setStatus(`Transfert ${file.name} (${fmtBytes(file.size)}) envoyé : ${r.task.id}`);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      void reload();
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <div>
      <h1>Resource Center</h1>
      <p className="muted">Machines physiques réelles, ressources réelles, tâches NOVPN. Coordinateur : {overview?.coordinator.url} — {overview?.coordinator.reachable ? 'atteignable' : 'indisponible'}</p>
      {error && <p className="error">{error}</p>}
      {status && <p className="muted">{status}</p>}

      <div className="panel" style={{ marginBottom: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <strong>Machines ({overview?.machines.length ?? 0})</strong>
          <button onClick={() => void reload()}>↻ Actualiser</button>
        </div>
        {(overview?.machines ?? []).map((m) => {
          const res = m.resources ?? {};
          const caps = m.capabilities ?? {};
          return (
            <div key={m.id} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
              <div className="row" style={{ alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className={`badge ${m.online ? 'ok' : 'err'}`}>{m.online ? 'EN LIGNE' : 'HORS LIGNE'}</span>
                <strong>{m.id}</strong>
                {m.self && <span className="badge planned">LOCAL</span>}
                {m.revoked && <span className="badge err">RÉVOQUÉE</span>}
                {!m.approved && !m.revoked && <span className="badge planned">EN ATTENTE</span>}
                <span className="muted" style={{ fontSize: 11 }}>{m.labels.join(', ')} · {m.agentVersion}</span>
              </div>
              <div style={{ marginTop: 4 }}>
                <ResourceLine label="CPU" value={`${res.cpuModel ?? caps.cpu ?? '—'} · ${res.cpuCores ?? caps.threads ?? '—'} cœurs`} />
                <ResourceLine label="GPU" value={caps.gpu ? `${caps.gpu} (VRAM ${fmtBytes(caps.vramMiB ? Number(caps.vramMiB) * 1024 * 1024 : NaN)})` : '—'} />
                <ResourceLine label="RAM" value={`${fmtBytes(res.ramFreeBytes ?? NaN)} libres / ${fmtBytes(res.ramTotalBytes ?? (caps.ramMiB ? Number(caps.ramMiB) * 1024 * 1024 : NaN))}`} />
                <ResourceLine label="Disque" value={res.disk && !('error' in (res.disk as object)) ? `${fmtBytes((res.disk as { freeBytes: number }).freeBytes)} libres / ${fmtBytes((res.disk as { totalBytes: number }).totalBytes)}` : '—'} />
                <ResourceLine label="Modèles IA" value={Array.isArray(res.aiModelsLocal) && res.aiModelsLocal.length ? res.aiModelsLocal.join(', ') : (m.self ? 'Ollama arrêté ou aucun modèle' : 'non remontés')} />
                <ResourceLine label="Capacités" value={Object.keys(caps).filter((k) => ['ping', 'ai.chat', 'ollama.chat', 'file.transfer'].includes(k)).join(', ') || '—'} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="panel" style={{ marginBottom: 12 }}>
        <strong>Nouvelle tâche</strong>
        <div className="row" style={{ marginTop: 6, gap: 8, flexWrap: 'wrap' }}>
          <select value={taskType} onChange={(e) => setTaskType(e.target.value as 'ping' | 'ai.chat')}>
            <option value="ping">ping</option>
            <option value="ai.chat">ai.chat (Ollama)</option>
          </select>
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">N'importe quel nœud capable</option>
            {runnable.map((m) => <option key={m.id} value={m.novpn?.nodeId ?? m.id}>{m.id}{m.novpn ? ` (NOVPN ${m.novpn.nodeId})` : ''}{m.self ? ' (local)' : ''}</option>)}
          </select>
          {taskType === 'ai.chat' && (
            <>
              <input placeholder="modèle (ex. qwen3:8b)" value={model} onChange={(e) => setModel(e.target.value)} style={{ width: 160 }} />
              <input placeholder="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} style={{ minWidth: 260 }} />
            </>
          )}
          <button className="primary" onClick={() => void submitTask()}>Exécuter</button>
        </div>
        <p className="muted" style={{ fontSize: 11, marginTop: 6 }}>Seules les machines approuvées et non révoquées sont sélectionnables. Cible = nodeId NOVPN. ai.chat exige <code>engine: "ollama"</code>. Le jeton admin du coordinateur reste côté serveur.</p>
      </div>

      <div className="panel" style={{ marginBottom: 12 }}>
        <strong>Transfert de fichier sécurisé</strong>
        <div className="row" style={{ marginTop: 6, gap: 8, flexWrap: 'wrap' }}>
          <input ref={fileRef} type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">N'importe quel nœud</option>
            {runnable.map((m) => <option key={m.id} value={m.novpn?.nodeId ?? m.id}>{m.id}{m.novpn ? ` (NOVPN ${m.novpn.nodeId})` : ''}</option>)}
          </select>
          <button className="primary" disabled={!file} onClick={() => void sendFile()}>Envoyer (chiffré, sha256 vérifié)</button>
        </div>
      </div>

      <div className="panel">
        <strong>Tâches ({tasks.length})</strong>
        {tasks.length === 0 && <p className="muted" style={{ marginTop: 8 }}>Aucune tâche pour le moment.</p>}
        {tasks.map((t) => (
          <div key={t.id} style={{ borderTop: '1px solid var(--line)', padding: '6px 0', fontSize: 12 }}>
            <div className="row" style={{ gap: 8, alignItems: 'center' }}>
              <span className={`badge ${t.status === 'done' ? 'ok' : t.status === 'error' || t.status === 'cancelled' ? 'err' : 'planned'}`}>{t.status}</span>
              <strong>{t.type}</strong>
              <span className="muted">→ {t.target || 'auto'}</span>
              <span className="muted">{t.id}</span>
              {!t.done && !t.cancelled && <button onClick={() => void cancelTask(t.id)}>Annuler</button>}
            </div>
            {t.error && <p className="error" style={{ margin: '4px 0' }}>{t.error}</p>}
            {t.result && <pre className="muted" style={{ margin: '4px 0', maxHeight: 120, overflow: 'auto', whiteSpace: 'pre-wrap' }}>{t.result.slice(0, 2000)}</pre>}
          </div>
        ))}
      </div>
    </div>
  );
}
