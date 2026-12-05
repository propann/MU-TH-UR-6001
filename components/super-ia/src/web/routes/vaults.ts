import type { VaultManager, VaultMode } from "../vault-manager.js";

/**
 * V08B — Vault Connect : API de gestion des coffres montables (loopback uniquement).
 * Montage lecture seule par défaut ; aucune écriture dans les coffres montés.
 */

async function readBody(request: any, max = 100_000): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > max) throw Object.assign(new Error("Corps trop volumineux."), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function handleVaultsRoute(
  vaults: VaultManager,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  try {
    if (path === "/api/vaults" && method === "GET") {
      // Disponibilité réelle (montage FUSE), taille du cache d'index local et date de dernière indexation.
      sendJson(response, 200, await vaults.list());
      return true;
    }
    if (path === "/api/vaults/default" && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      sendJson(response, 200, { vault: await vaults.setDefault(String(body.id || "")) });
      return true;
    }
    if (path === "/api/vaults/mount" && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      const mode: VaultMode = body.mode === "read-write" ? "read-write" : "read-only"; // défaut lecture seule
      const mount = await vaults.mount(String(body.path || ""), body.name ? String(body.name) : undefined, mode);
      sendJson(response, 201, { vault: mount });
      return true;
    }
    if (path === "/api/vaults/unmount" && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      await vaults.unmount(String(body.id || ""));
      sendJson(response, 200, { ok: true });
      return true;
    }
    const libMatch = path.match(/^\/api\/vaults\/([^/]+)\/library$/);
    if (libMatch && method === "GET") {
      sendJson(response, 200, { resources: await vaults.library(decodeURIComponent(libMatch[1])) });
      return true;
    }
    const graphMatch = path.match(/^\/api\/vaults\/([^/]+)\/graph$/);
    if (graphMatch && method === "GET") {
      sendJson(response, 200, await vaults.graph(decodeURIComponent(graphMatch[1])));
      return true;
    }
    const scanMatch = path.match(/^\/api\/vaults\/([^/]+)\/scan$/);
    if (scanMatch && method === "POST") {
      // Balayage incrémental + détection des changements externes (index hors du coffre).
      sendJson(response, 200, await vaults.scan(decodeURIComponent(scanMatch[1])));
      return true;
    }
    return false;
  } catch (error) {
    const status = (error as any)?.status ?? 500;
    sendJson(response, status, { error: status === 500 ? "Erreur interne coffres." : String((error as Error).message) });
    return true;
  }
}
