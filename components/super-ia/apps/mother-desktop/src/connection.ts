// NETWORK-05B — modes de connexion LOCAL / DISTANT pour Mother Desktop.
// LOCAL : same-origin (la passerelle sert /desktop et /api ensemble, aucun changement).
// DISTANT : URL HTTPS explicite du serveur Mother (ex. nom Tailscale de la passerelle).
// Seuls le mode et l'URL sont persistés (localStorage) : aucun secret, aucun mot de passe.
// Le jeton Bearer reste en mémoire vive uniquement (voir api.ts).
// Aucune IP ni nom DNS personnel n'est codé en dur ; aucune protection CORS/TLS/Origin
// n'est contournée (fetch standard, redirect:'error').

export type ConnectionMode = 'local' | 'distant';
export type ConnectionState = 'connected' | 'auth-required' | 'unreachable';

export interface ConnectionConfig {
  mode: ConnectionMode;
  baseUrl: string;
}

export interface ConnectionTestResult {
  state: ConnectionState;
  detail: string;
  baseUrl: string;
}

const KEY = 'mother-connection-v1';
const DEFAULT_CONFIG: ConnectionConfig = { mode: 'local', baseUrl: '' };

// Cache mémoire : source de vérité hors navigateur (tests) et relecture rapide.
let memoryCfg: ConnectionConfig | null = null;

function storageAvailable(): boolean {
  try { return typeof localStorage !== 'undefined'; } catch { return false; }
}

export function loadConnectionConfig(): ConnectionConfig {
  if (memoryCfg) return { ...memoryCfg };
  if (storageAvailable()) {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<ConnectionConfig>;
        memoryCfg = {
          mode: p.mode === 'distant' ? 'distant' : 'local',
          baseUrl: typeof p.baseUrl === 'string' ? p.baseUrl : '',
        };
        return { ...memoryCfg };
      }
    } catch { /* config illisible : défaut local */ }
  }
  memoryCfg = { ...DEFAULT_CONFIG };
  return { ...memoryCfg };
}

export function saveConnectionConfig(cfg: ConnectionConfig): void {
  memoryCfg = { mode: cfg.mode, baseUrl: cfg.baseUrl };
  if (storageAvailable()) {
    try { localStorage.setItem(KEY, JSON.stringify(memoryCfg)); } catch { /* stockage indisponible : on ignore */ }
  }
}

/**
 * Normalise l'URL de base distante. HTTPS exigé ; HTTP accepté uniquement en loopback
 * (développement / tests automatisés). Aucun identifiant dans l'URL.
 */
export function normalizeBaseUrl(raw: string): string {
  const t = raw.trim().replace(/\/+$/, '');
  if (!t) return '';
  let u: URL;
  try { u = new URL(t); } catch { throw new Error('URL invalide'); }
  const loopback = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
  if (u.protocol === 'http:' && !loopback) {
    throw new Error('Mode DISTANT : HTTPS requis (HTTP toléré en loopback uniquement, pour les tests).');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error(`Protocole non supporté : ${u.protocol}`);
  }
  if (u.username || u.password) {
    throw new Error("Aucun identifiant dans l'URL : le jeton Bearer se saisit dans Settings (mémoire vive).");
  }
  const path = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '');
  return u.origin + path;
}

/** URL de base effective : '' en LOCAL (same-origin), URL normalisée en DISTANT. */
export function getBaseUrl(): string {
  const cfg = loadConnectionConfig();
  if (cfg.mode !== 'distant') return '';
  try { return normalizeBaseUrl(cfg.baseUrl); } catch { return ''; }
}

/** Résout un chemin d'API vers l'URL effective (base distante + chemin relatif). */
export function resolveApiPath(path: string): string {
  const base = getBaseUrl();
  if (!base) return path;
  return base + (path.startsWith('/') ? path : '/' + path);
}

/**
 * Test de connexion explicite contre /healthz.
 * États : connected · auth-required (401/403) · unreachable (erreur réseau ou HTTP).
 */
export async function testConnection(signal?: AbortSignal): Promise<ConnectionTestResult> {
  const base = getBaseUrl();
  const url = resolveApiPath('/healthz');
  const label = base || '(same-origin local)';
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, redirect: 'error', signal });
    if (res.status === 401 || res.status === 403) {
      return { state: 'auth-required', detail: `HTTP ${res.status} — jeton Bearer requis (à saisir dans Settings, jamais stocké)`, baseUrl: label };
    }
    if (!res.ok) {
      return { state: 'unreachable', detail: `HTTP ${res.status} sur ${url}`, baseUrl: label };
    }
    return { state: 'connected', detail: `Connecté — ${url}`, baseUrl: label };
  } catch (e) {
    return { state: 'unreachable', detail: `Inaccessible (${e instanceof Error ? e.message : String(e)}) — ${url}`, baseUrl: label };
  }
}
