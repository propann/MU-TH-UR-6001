import type { PhotoService } from "../../photo/service.js";
import { photoStoragePolicy } from "../../photo/storage-policy.js";

/**
 * V15 — Mother Photo Lab : API HTTP (loopback).
 * Import non destructif (originaux immuables dans l'Asset Store), EXIF,
 * recettes non destructives, jobs worker réels, export, planches-contact,
 * vérification d'intégrité des originaux.
 */

async function readBody(request: any, max = 60_000_000): Promise<string> {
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

function b64ToBytes(b64: string): Uint8Array {
  const bin = Buffer.from(b64, "base64").subarray(0).toString("latin1");
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function handlePhotosRoute(
  service: PhotoService,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  // Politique de stockage local (décision opérateur) : sur le profil Cloud IONOS,
  // AUCUN import ni traitement photographique n'est accepté côté serveur (403).
  const storage = photoStoragePolicy();
  if (!storage.allowed && method !== "GET") {
    sendJson(response, 403, { ok: false, storageAvailable: false, error: storage.reason });
    return true;
  }
  try {
    if (path === "/api/photos/health" && method === "GET") {
      sendJson(response, 200, { ok: true, storageAvailable: storage.allowed, jobTypes: await service.jobTypes() });
      return true;
    }
    if (path === "/api/photos/verify" && method === "GET") {
      sendJson(response, 200, await service.verifyAllOriginals());
      return true;
    }
    if (path === "/api/photos" && method === "GET") {
      sendJson(response, 200, { photos: await service.listPhotos({
        project: url.searchParams.get("project") ?? undefined,
        tag: url.searchParams.get("tag") ?? undefined,
        format: url.searchParams.get("format") ?? undefined,
      }) });
      return true;
    }
    if (path === "/api/photos/import" && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      const r = await service.importPhoto(String(body.logicalPath ?? ""), b64ToBytes(String(body.contentBase64 ?? "")), { project: body.project, tags: body.tags });
      sendJson(response, 200, r);
      return true;
    }
    if (path === "/api/photos/import/batch" && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      const files = (body.files ?? []).map((f: { logicalPath: string; contentBase64: string }) => ({ logicalPath: String(f.logicalPath), bytes: b64ToBytes(String(f.contentBase64)) }));
      if (!Array.isArray(body.files) || !files.length) throw Object.assign(new Error("files requis."), { status: 400 });
      sendJson(response, 200, { results: await service.importBatch(files, { project: body.project }) });
      return true;
    }
    const m = path.match(/^\/api\/photos\/([0-9a-f]{64})(\/.*)?$/);
    if (m) {
      const id = m[1];
      const sub = m[2] ?? "";
      if (sub === "" && method === "GET") { sendJson(response, 200, await service.getPhoto(id)); return true; }
      if (sub === "/recipe" && method === "GET") { sendJson(response, 200, { recipe: await service.getRecipe(id) }); return true; }
      if (sub === "/recipe" && method === "POST") {
        const body = JSON.parse(await readBody(request, 100_000) || "{}");
        sendJson(response, 200, { recipe: await service.setRecipe(id, body.recipe) });
        return true;
      }
      if (sub === "/job" && method === "POST") {
        const body = JSON.parse(await readBody(request, 100_000) || "{}");
        sendJson(response, 200, await service.runJob(id, String(body.type), body.recipe));
        return true;
      }
      if (sub === "/derivatives" && method === "GET") {
        sendJson(response, 200, { derivatives: await service.listDerivativeKeys(id) });
        return true;
      }
      const dm = sub.match(/^\/derivatives\/([0-9a-f]{64}\.[a-z0-9]{1,8})$/);
      if (dm && method === "GET") {
        const bytes = await service.getDerivativeBytes(`${id}/${dm[1]}`);
        if (!bytes) { sendJson(response, 404, { error: "Dérivé absent." }); return true; }
        response.setHeader("Content-Type", dm[1].endsWith(".json") ? "application/json" : "image/jpeg");
        response.setHeader("Content-Length", String(bytes.byteLength));
        response.end(bytes);
        return true;
      }
    }
    if (path === "/api/photos/jobs/types" && method === "GET") {
      sendJson(response, 200, { types: await service.jobTypes() });
      return true;
    }
    return false;
  } catch (error) {
    const err = error as { status?: number; message?: string };
    sendJson(response, err.status ?? 400, { error: err.message ?? "Erreur photo lab." });
    return true;
  }
}
