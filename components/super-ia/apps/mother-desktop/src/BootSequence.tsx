import { useEffect, useState } from 'react';

// NOSTROMO-05B LOT 4 — séquence de démarrage vectorielle à états réels.
// États : prêt | indisponible | dégradé | hors-ligne | erreur.
// Chaque étape = une opération RÉELLEMENT exécutée en loopback, avec délai borné (3 s max).
// Aucun service distant ne bloque : en cas d'échec, on continue en mode dégradé.
// Aucune temporisation décorative : l'overlay disparaît dès que tout est réglé.
// prefers-reduced-motion respecté via CSS.

type StepState = 'pending' | 'ready' | 'unavailable' | 'degraded' | 'offline' | 'error';
type Step = { id: string; label: string; state: StepState; detail?: string };

const BOUND_MS = 3000;

async function probe<T>(path: string): Promise<{ ok: boolean; value?: T; offline?: boolean }> {
  try {
    const res = await fetch(path, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(BOUND_MS) });
    if (!res.ok) return { ok: false };
    return { ok: true, value: (await res.json()) as T };
  } catch (e) {
    const offline = e instanceof TypeError; // navigateur hors ligne / DNS bloqué
    return { ok: false, offline };
  }
}

export default function BootSequence({ onDone }: { onDone: () => void }) {
  const [steps, setSteps] = useState<Step[]>([
    { id: 'logo', label: 'Identité Mother CORE', state: 'ready' },
    { id: 'core', label: 'Core local', state: 'pending' },
    { id: 'modules', label: 'Modules', state: 'pending' },
    { id: 'vaults', label: 'Stockage documentaire', state: 'pending' },
    { id: 'speech', label: 'Voix locale', state: 'pending' },
    { id: 'network', label: 'État réseau', state: 'pending' },
  ]);

  useEffect(() => {
    let alive = true;
    const set = (id: string, state: StepState, detail?: string) =>
      setSteps((s) => s.map((x) => (x.id === id ? { ...x, state, detail } : x)));
    const run = async () => {
      const core = await probe<{ version?: string }>('/healthz');
      if (!alive) return;
      if (core.ok) set('core', 'ready', core.value?.version || 'ok');
      else set('core', core.offline ? 'offline' : 'error', core.offline ? 'réseau injoignable' : 'indisponible');

      const mods = await probe<{ modules: { state: string }[] }>('/api/modules');
      if (!alive) return;
      if (mods.ok) {
        const ko = (mods.value?.modules || []).filter((m) => m.state !== 'active').length;
        set('modules', ko === 0 ? 'ready' : 'degraded', `${mods.value?.modules.length || 0} actifs${ko ? `, ${ko} non actif(s)` : ''}`);
      } else set('modules', mods.offline ? 'offline' : 'error');

      const vaults = await probe<{ vaults: unknown[]; defaultVault?: string | null }>('/api/vaults');
      if (!alive) return;
      if (vaults.ok) set('vaults', 'ready', `${vaults.value?.vaults.length || 0} coffre(s)${vaults.value?.defaultVault ? '' : ', aucun par défaut'}`);
      else set('vaults', vaults.offline ? 'offline' : 'degraded', vaults.offline ? 'hors ligne' : 'aucun coffre monté');

      const speech = await probe<{ available: boolean; engine?: string }>('/api/speech/status');
      if (!alive) return;
      if (speech.ok && speech.value?.available) set('speech', 'ready', speech.value.engine || 'piper');
      else set('speech', 'unavailable', 'désactivée (facultatif)');

      const net = typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true;
      if (!alive) return;
      set('network', net ? 'ready' : 'offline', net ? 'connecté' : 'hors ligne — mode autonome');

      onDone();
    };
    void run();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const label = (s: Step) =>
    s.state === 'ready' ? 'prêt' : s.state === 'unavailable' ? 'indisponible' : s.state === 'degraded' ? 'dégradé' : s.state === 'offline' ? 'hors ligne' : s.state === 'error' ? 'erreur' : '';

  return (
    <div className="boot-overlay" role="status" aria-live="polite">
      <img src="/desktop/icons/mother-core-mono.svg" alt="" className="boot-logo" width={96} height={96} />
      <div className="boot-title">MOTHER <span>//</span> OS</div>
      <ul className="boot-steps">
        {steps.map((s) => (
          <li key={s.id} className={`step-${s.state}`}>
            <span className="boot-dot" aria-hidden="true" />
            {s.label}
            {s.state !== 'pending' && <span className={`boot-state st-${s.state}`}>{label(s)}</span>}
            {s.detail && <span className="muted"> — {s.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
