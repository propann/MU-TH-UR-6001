import type { DocContent, DocNode, SaveResult } from "./document-store.js";

/**
 * MCM-RDA-05 — DocumentStore distant : un coffre maître exposé par une autre instance
 * Mother (ex. cloud IONOS) est utilisable comme un coffre local read-write via son API
 * /api/docs (vault "memory"). Aucune écriture directe sur le volume : tout passe par
 * l'API authentifiée du core distant. Le credential n'est jamais stocké dans le montage :
 * il est résolu à la volée depuis le coffre-fort chiffré local (security/vault.ts).
 */

export const REMOTE_CRED_PROVIDER = "mother-cloud-gateway";

export type CredentialProvider = () => Promise<string | undefined>;

/** Valide l'URL de base d'un coffre distant : https obligatoire, sauf loopback (recette). */
export function validateRemoteUrl(raw: string): string {
  const url = new URL(String(raw || "").trim()) as URL;
  const loopback = url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.hostname === "::1";
  if (url.protocol === "https:") { /* ok */ }
  else if (url.protocol === "http:" && loopback) { /* recette locale uniquement */ }
  else throw Object.assign(new Error("URL de coffre distant invalide : https requis (http loopback accepté en recette)."), { status: 400 });
  if (url.username || url.password) throw Object.assign(new Error("Aucun credential dans l'URL : utiliser le coffre-fort local."), { status: 400 });
  return url.origin;
}

export class RemoteDocumentStore {
  private available = true;

  constructor(
    private baseUrl: string,
    private credProvider: CredentialProvider,
    readonly root: string = baseUrl,
  ) {}

  private async call<T>(method: string, path: string, body?: unknown, raw = false): Promise<T> {
    const url = this.baseUrl + path;
    const cred = await this.credProvider();
    const headers: Record<string, string> = {};
    if (cred) headers.authorization = "Basic " + (Buffer.from(`mother:${cred}`) as any).toString("base64");
    if (body !== undefined) headers["content-type"] = "application/json";
    let res: Response;
    try {
      // redirect: 'error' — jamais de suivi de redirection vers un autre hôte (le credential ne fuite pas).
      res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "error" });
    } catch (error) {
      this.available = false;
      throw Object.assign(new Error(`Coffre distant injoignable : ${this.baseUrl} (${String((error as Error).message)})`), { status: 502 });
    }
    if (res.status === 502 || res.status === 503 || res.status === 504) this.available = false;
    else this.available = true;
    if (raw) {
      if (!res.ok) throw Object.assign(new Error(`Coffre distant : HTTP ${res.status}`), { status: res.status });
      return { body: Buffer.from(await res.arrayBuffer() as any) as unknown as Buffer, mime: res.headers.get("content-type") ?? "application/octet-stream" } as unknown as T;
    }
    const text = await res.text();
    let json: any = undefined;
    try { json = text ? JSON.parse(text) : {}; } catch { json = { error: text }; }
    if (!res.ok) {
      // 409 : conflit de version explicite -> payload structuré retourné (la route le re-mappe en 409).
      if (res.status === 409 && json && typeof json === "object") return json as T;
      const err = Object.assign(new Error(String(json?.error ?? `HTTP ${res.status}`)), { status: res.status, payload: json });
      throw err;
    }
    return json as T;
  }

  status(): { root: string; available: boolean } {
    return { root: this.root, available: this.available };
  }

  private q(rel: string): string {
    return encodeURIComponent(rel);
  }

  async list(rel = ""): Promise<DocNode[]> {
    const r = await this.call<{ entries: DocNode[] }>("GET", `/api/docs/tree?vault=memory&path=${this.q(rel)}`);
    return r.entries;
  }

  async read(rel: string): Promise<DocContent> {
    return this.call<DocContent>("GET", `/api/docs/file?vault=memory&path=${this.q(rel)}`);
  }

  async create(rel: string, content = ""): Promise<SaveResult> {
    return this.call<SaveResult>("POST", `/api/docs/file`, { vault: "memory", path: rel, content });
  }

  async save(rel: string, content: string, baseSha256?: string): Promise<SaveResult> {
    return this.call<SaveResult>("PUT", `/api/docs/file`, { vault: "memory", path: rel, content, baseSha256 });
  }

  async mkdir(rel: string): Promise<{ ok: boolean; path: string }> {
    return this.call("POST", `/api/docs/mkdir`, { vault: "memory", path: rel });
  }

  async rename(from: string, to: string): Promise<{ ok: boolean; from: string; to: string; linksRewritten: number }> {
    return this.call("POST", `/api/docs/rename`, { vault: "memory", from, to });
  }

  async delete(rel: string): Promise<{ ok: boolean; trash: string }> {
    return this.call("POST", `/api/docs/delete`, { vault: "memory", path: rel });
  }

  async listTrash(): Promise<DocNode[]> {
    const r = await this.call<{ entries: DocNode[] }>("GET", `/api/docs/trash?vault=memory`);
    return r.entries;
  }

  async restore(trashRel: string): Promise<{ ok: boolean; path: string }> {
    return this.call("POST", `/api/docs/restore`, { vault: "memory", path: trashRel });
  }

  async listVersions(rel: string): Promise<{ version: string; size: number; mtime: string }[]> {
    const r = await this.call<{ versions: { version: string; size: number; mtime: string }[] }>("GET", `/api/docs/versions?vault=memory&path=${this.q(rel)}`);
    return r.versions;
  }

  async restoreVersion(rel: string, version: string): Promise<SaveResult> {
    return this.call<SaveResult>("POST", `/api/docs/versions/restore`, { vault: "memory", path: rel, version });
  }

  async recent(): Promise<string[]> {
    const r = await this.call<{ recent: string[] }>("GET", `/api/docs/recent?vault=memory`);
    return r.recent;
  }

  async journal(date?: string): Promise<DocContent> {
    return this.call<DocContent>("GET", `/api/docs/journal?vault=memory${date ? `&date=${this.q(date)}` : ""}`);
  }

  async search(query: string, limit = 12): Promise<Array<{ path: string; excerpt: string; score: number }>> {
    const r = await this.call<{ matches: Array<{ path: string; excerpt: string; score: number }> }>("POST", `/api/docs/search`, { vault: "memory", query });
    return (r.matches ?? []).slice(0, limit);
  }

  async attachment(rel: string): Promise<{ body: Buffer; mime: string }> {
    return this.call<{ body: Buffer; mime: string }>("GET", `/api/docs/attachment?vault=memory&path=${this.q(rel)}`, undefined, true);
  }

  async backlinks(rel: string): Promise<{ backlinks: string[] }> {
    return this.call("GET", `/api/docs/backlinks?vault=memory&path=${this.q(rel)}`);
  }

  async remoteGraph(): Promise<unknown> {
    return this.call("GET", `/api/vaults/memory/graph`);
  }

  async remoteLibrary(): Promise<unknown> {
    return this.call("GET", `/api/vaults/memory/library`);
  }

  async remoteStatus(): Promise<{ files?: number; scannedAt?: string }> {
    try {
      const v = await this.call<{ vaults: Array<{ files: number; scannedAt: string; available: boolean }> }>("GET", `/api/vaults`);
      const m = v.vaults?.find((x) => x.available) ?? v.vaults?.[0];
      return { files: m?.files, scannedAt: m?.scannedAt };
    } catch {
      return {};
    }
  }
}
