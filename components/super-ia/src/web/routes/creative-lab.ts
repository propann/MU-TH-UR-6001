import type { CreativeLabService } from "../../creative-lab/service.js";
import type { CompositionDoc } from "../../creative-lab/composition.js";
import { photoStoragePolicy } from "../../photo/storage-policy.js";

/**
 * V17 — Mother Creative Lab : API HTTP (loopback).
 * Projets multimédias, compositions, photobook, liaison Sonic. Originaux jamais modifiés.
 */

async function readBody(request: any, max = 30_000_000): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > max) throw Object.assign(new Error("Corps trop volumineux."), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const UUID_RE = /^[0-9a-f-]{36}$/;

export async function handleCreativeLabRoute(
  service: CreativeLabService,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  try {
    if (path === "/api/creative-lab/health" && method === "GET") {
      sendJson(response, 200, { ok: true, projects: service.listProjects().length, engine: "asset-store + darkroom + sharp" });
      return true;
    }
    if (path === "/api/creative-lab/projects" && method === "GET") {
      sendJson(response, 200, { projects: service.listProjects() });
      return true;
    }
    if (path === "/api/creative-lab/projects" && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      if (!body.name) { sendJson(response, 400, { error: "name requis." }); return true; }
      const p = await service.createProject(String(body.name), body.kind);
      sendJson(response, 201, { project: p });
      return true;
    }
    const projMatch = path.match(/^\/api\/creative-lab\/projects\/([0-9a-f-]{36})$/);
    if (projMatch && method === "GET") {
      const p = await service.getProject(projMatch[1]);
      if (!p) { sendJson(response, 404, { error: "Projet introuvable." }); return true; }
      sendJson(response, 200, { project: p });
      return true;
    }
    if (projMatch && method === "PATCH") {
      const body = JSON.parse(await readBody(request) || "{}");
      const p = await service.updateProject(projMatch[1], body, String(body.action ?? "update"), body.detail ? String(body.detail) : undefined);
      if (!p) { sendJson(response, 404, { error: "Projet introuvable." }); return true; }
      sendJson(response, 200, { project: p });
      return true;
    }
    if (projMatch && method === "DELETE") {
      sendJson(response, 200, { ok: await service.deleteProject(projMatch[1]) });
      return true;
    }
    const itemMatch = path.match(/^\/api\/creative-lab\/projects\/([0-9a-f-]{36})\/items$/);
    if (itemMatch && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      const p = await service.addItem(itemMatch[1], {
        kind: body.kind, ref: String(body.ref ?? ""), label: String(body.label ?? body.ref ?? ""),
        folder: String(body.folder ?? "/"), meta: body.meta,
      });
      if (!p) { sendJson(response, 404, { error: "Projet introuvable." }); return true; }
      sendJson(response, 201, { project: p });
      return true;
    }
    const delItemMatch = path.match(/^\/api\/creative-lab\/projects\/([0-9a-f-]{36})\/items\/([0-9a-f-]{36})$/);
    if (delItemMatch && method === "DELETE") {
      const p = await service.removeItem(delItemMatch[1], delItemMatch[2]);
      sendJson(response, 200, { project: p });
      return true;
    }
    const sonicMatch = path.match(/^\/api\/creative-lab\/projects\/([0-9a-f-]{36})\/sonic$/);
    if (sonicMatch && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      const p = await service.setSonic(sonicMatch[1], {
        pattern: String(body.pattern ?? ""), seriesAssetIds: Array.isArray(body.seriesAssetIds) ? body.seriesAssetIds.map(String) : [],
        bpm: body.bpm ? Number(body.bpm) : undefined, note: body.note ? String(body.note) : undefined,
      });
      if (!p) { sendJson(response, 404, { error: "Projet introuvable." }); return true; }
      sendJson(response, 200, { project: p });
      return true;
    }
    if (path === "/api/creative-lab/compositions/render" && method === "POST") {
      // Rendu d'images à partir d'assets photo : refusé sur le profil Cloud IONOS.
      const storage = photoStoragePolicy();
      if (!storage.allowed) {
        sendJson(response, 403, { ok: false, storageAvailable: false, error: storage.reason });
        return true;
      }
      const doc = JSON.parse(await readBody(request)) as CompositionDoc;
      if (!doc.width || !doc.height || !Array.isArray(doc.layers)) { sendJson(response, 400, { error: "doc invalide." }); return true; }
      const png = await service.renderCompositionPng(doc, Number(url.searchParams.get("width")) || undefined);
      response.statusCode = 200;
      response.setHeader("Content-Type", "image/png");
      response.setHeader("Cache-Control", "no-store");
      response.end(Buffer.from(png as unknown as string));
      return true;
    }
    return false;
  } catch (error) {
    const status = (error as any)?.status ?? 500;
    sendJson(response, status, { error: status === 500 ? "Erreur interne creative-lab." : String((error as Error).message) });
    return true;
  }
}
