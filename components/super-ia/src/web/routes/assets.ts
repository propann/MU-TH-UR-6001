import type { AssetService } from "../../creative/asset-service.js";
import { detectFormat } from "../../photo/formats.js";
import { photoStoragePolicy } from "../../photo/storage-policy.js";

/**
 * V14 — Asset Store : API HTTP (loopback, comme /api/vaults et /api/watch).
 * Moteur métier séparé du backend de stockage (voir creative/asset-service.ts).
 * Originaux immuables (SHA256), métadonnées versionnées, recherche lexicale,
 * jobs de dérivés (recettes validées, sans exécution de code), manifeste de
 * sauvegarde. Aucun accès au système de fichiers hors du backend déclaré.
 */

async function readBody(request: any, max = 40_000_000): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > max) throw Object.assign(new Error("Corps trop volumineux."), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const ID_RE = /^[0-9a-f]{64}$/;

/** Détection du contenu réel (octets magiques), jamais de l'extension. */
function isPhotoBytes(bytes: Uint8Array): boolean {
  try {
    const f = detectFormat(bytes);
    return f.kind === "raw" || f.format === "jpeg" || f.format === "png" || f.format === "tiff" || f.format === "webp";
  } catch { return false; }
}

export async function handleAssetsRoute(
  service: AssetService,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  // Politique de stockage local : sur le profil Cloud IONOS, aucun import photographique
  // (détecté par octets magiques, pas par extension) ni aucun traitement de dérivés image.
  const storage = photoStoragePolicy();
  try {
    if (path === "/api/assets/health" && method === "GET") {
      sendJson(response, 200, { ok: true, backend: (await service.backendStats()), module: "asset-store" });
      return true;
    }
    if (path === "/api/assets" && method === "GET") {
      const sp = url.searchParams;
      sendJson(response, 200, {
        assets: await service.list({
          includeTrashed: sp.get("includeTrashed") === "1",
          trashOnly: sp.get("trash") === "1",
          category: (sp.get("category") || undefined) as never,
          collection: sp.get("collection") || undefined,
          favorite: sp.get("favorite") === "1",
        }),
      });
      return true;
    }
    if (path === "/api/assets/categories" && method === "GET") {
      sendJson(response, 200, { categories: await service.listCategories() });
      return true;
    }
    if (path === "/api/assets/collections" && method === "GET") {
      sendJson(response, 200, { collections: await service.listCollections() });
      return true;
    }
    if (path === "/api/assets/search" && method === "GET") {
      sendJson(response, 200, { assets: await service.search(url.searchParams.get("q") ?? "", Number(url.searchParams.get("limit") ?? 50), url.searchParams.get("includeTrashed") === "1", url.searchParams.get("trash") === "1") });
      return true;
    }
    if (path === "/api/assets/import" && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      const b64: string = String(body.contentBase64 ?? "");
      // Décodage base64 -> octets (latin1 : bijection octet<->caractère, compatible shim Buffer).
      const bin = Buffer.from(b64, "base64").subarray(0).toString("latin1");
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      if (!bytes.byteLength) throw Object.assign(new Error("contentBase64 requis."), { status: 400 });
      if (!storage.allowed && isPhotoBytes(bytes)) {
        sendJson(response, 403, { ok: false, storageAvailable: false, error: storage.reason });
        return true;
      }
      const descriptor = await service.putOriginal(String(body.logicalPath ?? ""), new Uint8Array(bytes), {
        mime: body.mime, metadata: body.metadata, tags: body.tags, project: body.project,
        provenance: { source: body.source, tool: "mother-desktop", toolVersion: "0.1.0" },
      });
      sendJson(response, 200, descriptor);
      return true;
    }
    if (path === "/api/assets/import/batch" && method === "POST") {
      const body = JSON.parse(await readBody(request, 120_000_000) || "{}");
      if (!Array.isArray(body.files) || !body.files.length || body.files.length > 50) {
        throw Object.assign(new Error("files doit être un tableau (max 50)."), { status: 400 });
      }
      const results: { ok: boolean; descriptor?: unknown; logicalPath?: string; error?: string }[] = [];
      for (const f of body.files) {
        try {
          const bin = Buffer.from(String(f.contentBase64 ?? ""), "base64").subarray(0).toString("latin1");
          const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
          if (!bytes.byteLength) throw new Error("contentBase64 requis.");
          if (!storage.allowed && isPhotoBytes(bytes)) {
            results.push({ ok: false, logicalPath: String(f?.logicalPath ?? ""), error: storage.reason ?? "Stockage photographique indisponible sur ce profil." });
            continue;
          }
          const descriptor = await service.putOriginal(String(f.logicalPath ?? ""), bytes, {
            mime: f.mime, metadata: f.metadata, tags: f.tags, project: f.project,
            provenance: { source: f.source, tool: "mother-desktop", toolVersion: "0.1.0" },
          });
          results.push({ ok: true, descriptor, logicalPath: String(f.logicalPath ?? "") });
        } catch (error) {
          results.push({ ok: false, logicalPath: String(f?.logicalPath ?? ""), error: (error as Error).message });
        }
      }
      sendJson(response, 200, { results, imported: results.filter((r) => r.ok).length });
      return true;
    }
    if (path === "/api/assets/backup/manifest" && method === "GET") {
      sendJson(response, 200, await service.backupManifest());
      return true;
    }
    if (path === "/api/assets/jobs/process" && method === "POST") {
      // Les jobs de dérivés ne concernent que des images (Photo Lab) : refusés sur Cloud IONOS.
      if (!storage.allowed) {
        sendJson(response, 403, { ok: false, storageAvailable: false, error: storage.reason });
        return true;
      }
      sendJson(response, 200, { processed: await service.processJobs() });
      return true;
    }
    const m = path.match(/^\/api\/assets\/([0-9a-f]{64})(\/.*)?$/);
    if (m) {
      const id = m[1];
      const sub = m[2] ?? "";
      if (sub === "" && method === "GET") { sendJson(response, 200, await service.getDescriptor(id)); return true; }
      if (sub === "/content" && method === "GET") {
        const bytes = await service.getOriginal(id);
        if (!bytes) { sendJson(response, 404, { error: "Original absent du backend." }); return true; }
        const descriptor = await service.getDescriptor(id);
        response.setHeader("Content-Type", descriptor?.mime ?? "application/octet-stream");
        response.setHeader("Content-Length", String(bytes.byteLength));
        response.end(bytes);
        return true;
      }
      if (sub === "/verify" && method === "GET") {
        const bytes = await service.getOriginal(id);
        sendJson(response, 200, { ok: bytes ? await service.verify(id, bytes) : false });
        return true;
      }
      if (sub === "/metadata" && method === "POST") {
        const body = JSON.parse(await readBody(request, 1_000_000) || "{}");
        sendJson(response, 200, await service.updateMetadata(id, body));
        return true;
      }
      if (sub === "/favorite" && method === "POST") {
        const body = JSON.parse(await readBody(request, 1_000) || "{}");
        sendJson(response, 200, await service.setFavorite(id, body.favorite === true));
        return true;
      }
      if (sub === "/collections" && method === "POST") {
        const body = JSON.parse(await readBody(request, 10_000) || "{}");
        if (!Array.isArray(body.collections)) throw Object.assign(new Error("collections doit être un tableau."), { status: 400 });
        sendJson(response, 200, await service.setCollections(id, body.collections));
        return true;
      }
      if (sub === "/trash" && (method === "POST" || method === "DELETE")) {
        sendJson(response, 200, await service.trash(id));
        return true;
      }
      if (sub === "/restore" && method === "POST") {
        sendJson(response, 200, await service.restore(id));
        return true;
      }
      if (sub === "/download" && method === "GET") {
        const bytes = await service.getOriginal(id);
        if (!bytes) { sendJson(response, 404, { error: "Original absent du backend." }); return true; }
        const descriptor = await service.getDescriptor(id);
        const name = (descriptor?.logicalPath.split("/").pop() ?? id).replace(/[^\w.()\[\]-]/g, "_");
        response.setHeader("Content-Type", descriptor?.mime ?? "application/octet-stream");
        response.setHeader("Content-Length", String(bytes.byteLength));
        response.setHeader("Content-Disposition", `attachment; filename="${name}"`);
        response.end(bytes);
        return true;
      }
      if (sub === "/versions" && method === "GET") { sendJson(response, 200, { versions: await service.listVersions(id) }); return true; }
      if (sub === "/derivatives" && method === "GET") { sendJson(response, 200, { jobs: await service.listJobs(id) }); return true; }
      if (sub === "/derivatives" && method === "POST") {
        const body = JSON.parse(await readBody(request, 100_000) || "{}");
        sendJson(response, 200, await service.queueDerivative(id, body.recipe));
        return true;
      }
    }
    return false;
  } catch (error) {
    const err = error as { status?: number; message?: string };
    sendJson(response, err.status ?? 400, { error: err.message ?? "Erreur asset store." });
    return true;
  }
}
