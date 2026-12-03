/**
 * NOSTROMO-01 LOT 6 — Mother Presence : moteur de présentation INDÉPENDANT du modèle IA.
 * - L'état système est déterminé par le backend (health/modules), jamais par le LLM.
 * - Aucun faux indicateur de raisonnement : on affiche un état vérifié ou rien.
 * - Le texte streamé reste immédiatement accessible (pas d'attente d'animation).
 */

export type PresenceState = 'standby' | 'nominal' | 'analysis' | 'creative' | 'warning' | 'critical' | 'offline';

export interface PresenceSnapshot {
  state: PresenceState;
  label: string;          // libellé textuel (la couleur n'est jamais seule)
  detail?: string;        // source réelle : ex. "3 modules actifs", "Ollama indisponible"
  at: string;
}

/** Déduit l'état de présence UNIQUEMENT de données backend vérifiées. */
export function derivePresence(health: { ok: boolean } | null, modules: { id: string; state: string; health?: { ok: boolean; detail?: string } }[] | null, ollamaReachable?: boolean): PresenceSnapshot {
  const at = new Date().toISOString();
  // DESKTOP-ACTIVATION-01 : health null = NON VÉRIFIÉ (chargement ou parsing en échec),
  // jamais déclaré "HORS LIGNE" — offline exige une réponse healthz explicite ok:false.
  if (health === null || health === undefined) return { state: 'standby', label: 'NON VÉRIFIÉ', detail: 'healthz non reçu', at };
  if (health.ok === false) return { state: 'offline', label: 'HORS LIGNE', detail: 'healthz ok=false', at };
  const ko = (modules ?? []).filter((m) => m.state === 'active' && m.health && !m.health.ok);
  if (ko.length > 0) return { state: 'warning', label: 'DÉGRADÉ', detail: ko.map((m) => `${m.id}: ${m.health?.detail ?? 'ko'}`).join(', '), at };
  if (ollamaReachable === false) return { state: 'warning', label: 'IA LOCALE INDISPONIBLE', detail: 'Ollama 11434 injoignable', at };
  const active = (modules ?? []).filter((m) => m.state === 'active').length;
  return { state: 'nominal', label: 'NOMINAL', detail: `${active} modules actifs`, at };
}

/** États expressifs de session (registre), séparés de l'état système. */
export type ExpressiveRegister = 'neutre' | 'analyse' | 'creation' | 'alerte';

/** Modes de présence (contrat PRESENCE-VECTOR-VOICE). */
export type PresenceMode = 'immersif' | 'discret' | 'statique' | 'silence';

/**
 * Modulation contrôlée de l'intensité lumineuse (0..1) selon le registre expressif.
 * En mode 'statique'/'silence', ou avec prefers-reduced-motion : intensité fixe 0.6, sans animation.
 */
export function intensityFor(register: ExpressiveRegister, mode: PresenceMode): number {
  if (mode === 'statique' || mode === 'silence') return 0.6;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 0.6;
  if (mode === 'discret') return 0.45;
  switch (register) {
    case 'analyse': return 0.75;
    case 'creation': return 0.85;
    case 'alerte': return 1.0;
    default: return 0.6;
  }
}

/** Curseur discret de streaming : affiché tant que le flux SSE est actif. Le texte reste immédiatement accessible. */
export function streamingCursor(active: boolean, mode: PresenceMode): string {
  if (!active || mode === 'statique' || mode === 'silence') return '';
  return '▌';
}

/** Vitesse de streaming : l'utilisateur contrôle ; le texte reste accessible immédiatement. */
export interface StreamOptions { charsPerTick?: number; tickMs?: number; enabled?: boolean }

/**
 * Découpe un texte déjà reçu en fragments pour un affichage progressif FACULTATIF.
 * Par défaut (enabled=false) retourne le texte entier immédiatement.
 */
export function* streamChunks(text: string, opts: StreamOptions = {}): Generator<string> {
  if (opts.enabled === false || !text) { yield text; return; }
  const cpt = Math.max(1, opts.charsPerTick ?? 2);
  const total = text.length;
  for (let i = 0; i < total; i += cpt) yield text.slice(0, i + cpt);
  if (total === 0) yield '';
}
