import type { DocumentStore } from "../document-store.js";

/**
 * V08 — Mother Memory : API documentaire locale (serveur privé loopback uniquement).
 * Toutes les écritures passent par DocumentStore : racine configurée, anti-traversée,
 * anti-lien symbolique, écriture atomique, versionnement, corbeille, détection de conflit.
 * Aucun contenu n'est transmis à un fournisseur distant.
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
  store: DocumentStore,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  try {
    if (path === "/api/docs/status" && method === "GET") {
      sendJson(response, 200, { ...store.status(), schemaVersion: 1 });
      return true;
    }
    if (path === "/api/docs/tree" && method === "GET") {
      const rel = url.searchParams.get("path") ?? "";
      sendJson(response, 200, { path: rel, entries: await store.list(rel) });
      return true;
    }
    if (path === "/api/docs/file" && method === "GET") {
      const rel = url.searchParams.get("path") ?? "";
      if (!rel) { sendJson(response, 400, { error: "Paramètre path requis." }); return true; }
      sendJson(response, 200, await store.read(rel));
      return true;
    }
    if (path === "/api/docs/file" && method === "POST") {
      const body = await json(request);
      const result = await store.create(String(body.path || ""), String(body.content ?? ""));
      sendJson(response, result.ok ? 201 : 409, result);
      return true;
    }
    if (path === "/api/docs/file" && method === "PUT") {
      const body = await json(request);
      const result = await store.save(String(body.path || ""), String(body.content ?? ""), body.baseSha256 ? String(body.baseSha256) : undefined);
      sendJson(response, result.conflict ? 409 : 200, result);
      return true;
    }
    if (path === "/api/docs/mkdir" && method === "POST") {
      sendJson(response, 201, await store.mkdir(String((await json(request)).path || "")));
      return true;
    }
    if (path === "/api/docs/rename" && method === "POST") {
      const body = await json(request);
      sendJson(response, 200, await store.rename(String(body.from || ""), String(body.to || "")));
      return true;
    }
    if (path === "/api/docs/delete" && method === "POST") {
      sendJson(response, 200, await store.delete(String((await json(request)).path || "")));
      return true;
    }
    if (path === "/api/docs/trash" && method === "GET") {
      sendJson(response, 200, { entries: await store.listTrash() });
      return true;
    }
    if (path === "/api/docs/restore" && method === "POST") {
      sendJson(response, 200, await store.restore(String((await json(request)).path || "")));
      return true;
    }
    if (path === "/api/docs/search" && method === "POST") {
      const body = await json(request);
      sendJson(response, 200, { query: String(body.query || ""), matches: await store.search(String(body.query || "")) });
      return true;
    }
    if (path === "/api/docs/recent" && method === "GET") {
      sendJson(response, 200, { recent: await store.recent() });
      return true;
    }
    if (path === "/api/docs/versions" && method === "GET") {
      const rel = url.searchParams.get("path") ?? "";
      if (!rel) { sendJson(response, 400, { error: "Paramètre path requis." }); return true; }
      sendJson(response, 200, { path: rel, versions: await store.listVersions(rel) });
      return true;
    }
    if (path === "/api/docs/versions/restore" && method === "POST") {
      const body = await json(request);
      const result = await store.restoreVersion(String(body.path || ""), String(body.version || ""));
      sendJson(response, result.ok ? 200 : 409, result);
      return true;
    }
    if (path === "/api/docs/journal" && method === "GET") {
      sendJson(response, 200, await store.journal(url.searchParams.get("date") ?? undefined));
      return true;
    }
    if (path === "/api/docs/draft" && method === "POST") {
      // Brouillon IA dans Inbox/ du coffre documentaire — confirmation humaine requise ensuite.
      const body = await json(request);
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
