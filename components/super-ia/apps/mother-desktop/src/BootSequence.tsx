import { useEffect, useState } from 'react';
import { apiGet } from './api';

// NOSTROMO-05A LOT 5 — séquence de démarrage vectorielle.
// Chaque étape affichée est une étape RÉELLEMENT exécutée (appel loopback).
// Aucune temporisation décorative : l'overlay disparaît dès que tout est réglé.
// Respecte prefers-reduced-motion (classe .reduced sur le body / média query CSS).

type Step = { id: string; label: string; done: boolean; detail?: string };

export default function BootSequence({ onDone }: { onDone: () => void }) {
  const [steps, setSteps] = useState<Step[]>([
    { id: 'logo', label: 'Identité Mother CORE', done: true },
    { id: 'core', label: 'Core local', done: false },
    { id: 'modules', label: 'Modules', done: false },
    { id: 'vaults', label: 'Coffres documentaires', done: false },
    { id: 'speech', label: 'Voix locale', done: false },
  ]);

  useEffect(() => {
    let alive = true;
    const mark = (id: string, detail?: string) =>
      setSteps((s) => s.map((x) => (x.id === id ? { ...x, done: true, detail } : x)));
    const run = async () => {
      const core = await apiGet<{ version?: string }>('/healthz').then((h) => h.version || 'ok').catch(() => 'indisponible');
      if (alive) mark('core', String(core));
      const mods = await apiGet<{ modules: unknown[] }>('/api/modules').then((m) => `${m.modules.length} actifs`).catch(() => 'indisponible');
      if (alive) mark('modules', String(mods));
      const vaults = await apiGet<{ vaults: unknown[] }>('/api/vaults').then((v) => `${v.vaults.length} coffre(s)`).catch(() => 'indisponible');
      if (alive) mark('vaults', String(vaults));
      const speech = await apiGet<{ available: boolean; engine?: string }>('/api/speech/status').then((s) => (s.available ? s.engine || 'ok' : 'désactivée')).catch(() => 'indisponible');
      if (alive) mark('speech', String(speech));
      if (alive) onDone();
    };
    void run();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="boot-overlay" role="status" aria-live="polite">
      <img src="/desktop/icons/mother-core-mono.svg" alt="" className="boot-logo" width={96} height={96} />
      <div className="boot-title">MOTHER <span>//</span> OS</div>
      <ul className="boot-steps">
        {steps.map((s) => (
          <li key={s.id} className={s.done ? 'done' : 'pending'}>
            <span className="boot-dot" aria-hidden="true" />
            {s.label}
            {s.detail && <span className="muted"> — {s.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
