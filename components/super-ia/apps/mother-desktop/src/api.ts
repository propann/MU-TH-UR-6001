// Client API Mother Desktop. Le jeton Bearer (si requis, ex. entrée LAN)
// reste en mémoire uniquement — jamais dans localStorage ni dans le bundle.
// NETWORK-05B : tous les chemins passent par resolveApiPath (mode LOCAL same-origin
// ou DISTANT via URL de base HTTPS configurable) — requêtes API et streaming SSE préservés.
import { resolveApiPath } from './connection';

let bearerToken: string | null = null;

export function setBearerToken(token: string | null): void {
  bearerToken = token && token.trim() ? token.trim() : null;
}

function headers(extra: Record<string, string> = {}): Record<string, string> {
  return { ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}), ...extra };
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(resolveApiPath(path), { headers: headers(), redirect: 'error' });
  if (!res.ok) throw new Error(`HTTP ${res.status} sur ${path}`);
  return (await res.json()) as T;
}

async function apiSend<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(resolveApiPath(path), {
    method,
    headers: headers({ 'Content-Type': 'application/json' }),
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'error',
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status} sur ${path}`) as Error & { status?: number; data?: unknown };
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> { return apiSend<T>('POST', path, body); }
export function apiPut<T>(path: string, body?: unknown): Promise<T> { return apiSend<T>('PUT', path, body); }

export interface ModuleInventory {
  schemaVersion: number;
  generatedAt: string;
  modules: {
    id: string;
    version: string;
    state: string;
    capabilities: { id: string; description: string; permissions: string[] }[];
    dependencies: string[];
    permissions: string[];
    health: { ok: boolean; detail?: string };
  }[];
}

export interface Health {
  ok: boolean;
  localOnly: boolean;
}

export interface ModelsResponse {
  models: { name: string }[];
}

export interface NodesResponse {
  nodes: unknown[];
  [k: string]: unknown;
}

/** Flux SSE du chat : délègue chaque événement JSON à onEvent. */
export async function chatStream(
  body: unknown,
  onEvent: (event: { type: string; [k: string]: unknown }) => void,
  signal: AbortSignal,
): Promise<void> {
  const res = await fetch(resolveApiPath('/api/chat?stream=1'), {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
    signal,
    redirect: 'error',
  });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status} sur /api/chat`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      try {
        onEvent(JSON.parse(line.slice(5).trim()));
      } catch {
        /* événement malformé ignoré */
      }
    }
  }
}
