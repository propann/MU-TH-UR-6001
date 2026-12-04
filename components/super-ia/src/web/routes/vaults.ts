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
      // MCM-RDA-05 : montage d'un coffre distant par URL (API HTTP) — aucun credential dans le body.
      if (body.url) {
        const mount = await vaults.mountRemote(String(body.url), body.name ? String(body.name) : undefined, mode);
        sendJson(response, 201, { vault: mount });
        return true;
      }
      const mount = await vaults.mount(String(body.path || ""), body.name ? String(body.name) : undefined, mode);
      sendJson(response, 201, { vault: mount });
      return true;
    }
    if (path === "/api/vaults/remote-credential" && method === "POST") {
      // Credential du coffre distant : chiffré AES-256-GCM dans le coffre-fort LOCAL, jamais renvoyé.
      const { saveEncryptedApiKey } = await import("../../security/vault.js");
      const { REMOTE_CRED_PROVIDER } = await import("../remote-store.js");
      const body = JSON.parse(await readBody(request) || "{}");
      const secret = String(body.secret || "");
      if (!secret) { sendJson(response, 400, { error: "Secret requis." }); return true; }
      const r = await saveEncryptedApiKey(REMOTE_CRED_PROVIDER, secret, { envVarName: "MOTHER_CLOUD_GATEWAY_PASSWORD", root: vaults.controlRoot });
      sendJson(response, 200, { provider: r.provider, preview: r.preview, set: true });
      return true;
    }
    if (path === "/api/vaults/remote-credential" && method === "GET") {
      const { loadVaultStore } = await import("../../security/vault.js");
      const { REMOTE_CRED_PROVIDER } = await import("../remote-store.js");
      const { store } = await loadVaultStore(vaults.controlRoot);
      const e = store.entries[REMOTE_CRED_PROVIDER];
      sendJson(response, 200, { set: !!e, preview: e?.preview });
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
