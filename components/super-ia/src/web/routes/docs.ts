import { listCached, readCached } from "../../core/doc-cache.js";
import { join } from "node:path";
import { extractLinks, extractTags, parseFrontmatter } from "../document-store.js";
import type { DocNode, DocumentStore } from "../document-store.js";
import type { VaultManager } from "../vault-manager.js";

/**
 * V08/V08B — Mother Memory + Vault Connect : API documentaire (serveur privé loopback).
 * - Par défaut, le coffre "memory" (racine V08, read-write).
 * - Paramètre `vault` (query ou body) pour lire un coffre monté ; lecture seule par défaut,
 *   écriture refusée (403) sauf coffre explicitement monté read-write.
 * - Pièces jointes servies en lecture seule avec anti-traversée/symlink et plafond de taille.
 */

async function readBody(request: any, max = 600_000): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > max) throw Object.assign(new Error("Corps trop volumineux."), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function json(request: any): Promise<any> {
  return readBody(request).then((raw) => (raw ? JSON.parse(raw) : {}));
}

const sendError = (sendJson: any, response: any, error: unknown) => {
  const status = (error as any)?.status ?? 500;
  sendJson(response, status, { error: status === 500 ? "Erreur interne documentaire." : String((error as Error).message) });
};

export async function handleDocsRoute(
  vaults: VaultManager,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  try {
    // Résolution du coffre cible : query pour GET, body.vault pour les écritures.
    const vaultQuery = url.searchParams.get("vault") ?? "memory";
    const resolveStore = async (body?: any, forWrite = false, explicitId?: string) => {
      const id = explicitId ?? (forWrite ? String(body?.vault ?? "memory") : vaultQuery);
      const { store, mode } = await vaults.storeFor(id);
      if (forWrite && mode !== "read-write") {
        throw Object.assign(new Error("Coffre monté en lecture seule : écriture refusée."), { status: 403 });
      }
      return { store, id };
    };

    // Repli hors ligne : sert le cache local versionné quand le coffre est indisponible
    // (montage FUSE mort, machine hors ligne). Jamais d'écrasement, lecture seule.
    const cacheRoot = () => join(vaults.controlHomeDir, "doc-cache");
    const sendFromCache = async (rel: string): Promise<boolean> => {
      const cached = await readCached(cacheRoot(), vaultQuery, rel);
      if (!cached) return false;
      const text = cached.content.toString();
      const { frontmatter } = parseFrontmatter(text);
      sendJson(response, 200, {
        path: rel.split(/[/\\]/).join("/"),
        content: text,
        sha256: cached.sha256,
        mtime: null,
        frontmatter,
        tags: extractTags(text, frontmatter),
        links: extractLinks(text),
        fromCache: true,
        vault: vaultQuery,
      });
      return true;
    };
    if (path === "/api/docs/status" && method === "GET") {
      try {
        const { store, id } = await resolveStore();
        sendJson(response, 200, { ...store.status(), vault: id, schemaVersion: 2 });
      } catch (err) {
        const cached = await listCached(cacheRoot(), vaultQuery);
        if (!cached.length && (err as any)?.status === 404) throw err; // coffre inconnu : 404 conservé
        sendJson(response, 200, { root: "", available: false, fromCache: true, cachedFiles: cached.length, vault: vaultQuery, schemaVersion: 2 });
      }
      return true;
    }
    if (path === "/api/docs/tree" && method === "GET") {
      const rel = url.searchParams.get("path") ?? "";
      try {
        const { store } = await resolveStore();
        sendJson(response, 200, { path: rel, vault: vaultQuery, entries: await store.list(rel) });
      } catch (err) {
        const cached = await listCached(cacheRoot(), vaultQuery);
        if (!cached.length && (err as any)?.status === 404) throw err; // coffre inconnu : 404 conservé
        const prefix = rel ? rel.split(/[/\\]/).join("/") + "/" : "";
        const nodes = new Map<string, DocNode>();
        for (const p of cached) {
          if (prefix && !p.startsWith(prefix)) continue;
          const parts = (prefix ? p.slice(prefix.length) : p).split("/").filter(Boolean);
          if (!parts.length) continue;
          const existing = nodes.get(parts[0]);
          const node: DocNode = { name: parts[0], path: prefix + parts[0], type: parts.length === 1 ? "file" : "dir", size: 0, mtime: "" };
          if (!existing || (existing.type === "dir" && node.type === "file")) nodes.set(parts[0], node);
        }
        const entries = [...nodes.values()].sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, "fr") : a.type === "dir" ? -1 : 1));
        sendJson(response, 200, { path: rel, vault: vaultQuery, entries, fromCache: true });
      }
      return true;
    }
    if (path === "/api/docs/file" && method === "GET") {
      const rel = url.searchParams.get("path") ?? "";
      if (!rel) { sendJson(response, 400, { error: "Paramètre path requis." }); return true; }
      let store: DocumentStore | null = null;
      let resolveErr: unknown = null;
      try { ({ store } = await resolveStore()); } catch (err) { resolveErr = err; }
      if (store) {
        try {
          sendJson(response, 200, await store.read(rel));
          return true;
        } catch (err) {
          // Erreur client réelle (404/403/413) : on ne masque pas. Le reste (EIO, FUSE mort) tente le cache.
          if ((err as any)?.status && (err as any).status < 500) throw err;
          if (await sendFromCache(rel)) return true;
          throw err;
        }
      }
      // Coffre indisponible (FUSE mort, hors ligne) : repli sur le cache local versionné.
      if (await sendFromCache(rel)) return true;
      if ((resolveErr as any)?.status) throw resolveErr; // ex. 404 coffre inconnu
      throw Object.assign(new Error("Coffre indisponible et document absent du cache local."), { status: 503 });
    }
    if (path === "/api/docs/attachment" && method === "GET") {
      // Lecture seule de toute pièce jointe (image, PDF, etc.) d'un coffre monté.
      const rel = url.searchParams.get("path") ?? "";
      if (!rel) { sendJson(response, 400, { error: "Paramètre path requis." }); return true; }
      const { body, mime } = await vaults.attachment(vaultQuery, rel);
      response.setHeader("Content-Type", mime);
      response.setHeader("Cache-Control", "no-store");
      response.end(body);
      return true;
    }
    if (path === "/api/docs/backlinks" && method === "GET") {
      const rel = url.searchParams.get("path") ?? "";
      if (!rel) { sendJson(response, 400, { error: "Paramètre path requis." }); return true; }
      sendJson(response, 200, await vaults.backlinks(vaultQuery, rel));
      return true;
    }
    if (path === "/api/docs/file" && method === "POST") {
      const body = await json(request);
      const { store } = await resolveStore(body, true);
      const result = await store.create(String(body.path || ""), String(body.content ?? ""));
      sendJson(response, result.ok ? 201 : 409, result);
      return true;
    }
    if (path === "/api/docs/file" && method === "PUT") {
      const body = await json(request);
      const { store } = await resolveStore(body, true);
      const result = await store.save(String(body.path || ""), String(body.content ?? ""), body.baseSha256 ? String(body.baseSha256) : undefined);
      sendJson(response, result.conflict ? 409 : 200, result);
      return true;
    }
    if (path === "/api/docs/mkdir" && method === "POST") {
      const body = await json(request);
      const { store } = await resolveStore(body, true);
      sendJson(response, 201, await store.mkdir(String(body.path || "")));
      return true;
    }
    if (path === "/api/docs/rename" && method === "POST") {
      const body = await json(request);
      const { store } = await resolveStore(body, true);
      sendJson(response, 200, await store.rename(String(body.from || ""), String(body.to || "")));
      return true;
    }
    if (path === "/api/docs/delete" && method === "POST") {
      const body = await json(request);
      const { store } = await resolveStore(body, true);
      sendJson(response, 200, await store.delete(String(body.path || "")));
      return true;
    }
    if (path === "/api/docs/trash" && method === "GET") {
      const { store } = await resolveStore();
      sendJson(response, 200, { entries: await store.listTrash() });
      return true;
    }
    if (path === "/api/docs/restore" && method === "POST") {
      const body = await json(request);
      const { store } = await resolveStore(body, true);
      sendJson(response, 200, await store.restore(String(body.path || "")));
      return true;
    }
    if (path === "/api/docs/search" && method === "POST") {
      const body = await json(request);
      const vaultId = String(body.vault ?? vaultQuery);
      const { store } = await resolveStore(body, false, vaultId);
      sendJson(response, 200, { query: String(body.query || ""), vault: vaultId, matches: await store.search(String(body.query || "")) });
      return true;
    }
    if (path === "/api/docs/recent" && method === "GET") {
      // Coffre monté : récents calculés depuis l'index local (le coffre read-only n'a pas de .meta).
      if (vaultQuery !== "memory") {
        sendJson(response, 200, { recent: await vaults.recent(vaultQuery, 10), vault: vaultQuery });
        return true;
      }
      const { store } = await resolveStore();
      sendJson(response, 200, { recent: await store.recent() });
      return true;
    }
    if (path === "/api/docs/versions" && method === "GET") {
      const { store } = await resolveStore();
      const rel = url.searchParams.get("path") ?? "";
      if (!rel) { sendJson(response, 400, { error: "Paramètre path requis." }); return true; }
      sendJson(response, 200, { path: rel, versions: await store.listVersions(rel) });
      return true;
    }
    if (path === "/api/docs/versions/restore" && method === "POST") {
      const body = await json(request);
      const { store } = await resolveStore(body, true);
      const result = await store.restoreVersion(String(body.path || ""), String(body.version || ""));
      sendJson(response, result.ok ? 200 : 409, result);
      return true;
    }
    if (path === "/api/docs/journal" && method === "GET") {
      const { store } = await resolveStore();
      sendJson(response, 200, await store.journal(url.searchParams.get("date") ?? undefined));
      return true;
    }
    if (path === "/api/docs/draft" && method === "POST") {
      // Brouillon IA dans Inbox/ du coffre courant — confirmation humaine requise ensuite.
      const body = await json(request);
      const { store } = await resolveStore(body, true);
      const title = String(body.title || "Note IA").trim().slice(0, 100);
      const content = String(body.content || "").trim().slice(0, 80_000);
      if (!content) { sendJson(response, 400, { error: "Contenu vide." }); return true; }
      const safeTitle = title.normalize("NFKD").replace(/[^a-zA-Z0-9À-ÿ _-]/g, "").replace(/\s+/g, " ").trim() || "Note IA";
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const rel = `Inbox/${stamp} — ${safeTitle}.md`;
      const sources = Array.isArray(body.sources) ? body.sources.map(String).filter((s: string) => s.endsWith(".md") && !s.includes("..") && !s.startsWith("/")).slice(0, 20) : [];
      const note = `---\ncreated: ${new Date().toISOString()}\nsource: Mother IA\nstatus: brouillon\n---\n\n# ${title}\n\n${content}\n${sources.length ? `\n## Sources\n\n${sources.map((s: string) => `- [[${s.replace(/\.md$/i, "")}]]`).join("\n")}\n` : ""}`;
      const result = await store.save(rel, note);
      sendJson(response, 201, result);
      return true;
    }
    return false;
  } catch (error) {
    sendError(sendJson, response, error);
    return true;
  }
}
