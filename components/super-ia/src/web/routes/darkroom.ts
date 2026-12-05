import type { DarkroomService } from "../../darkroom/service.js";
import { photoStoragePolicy } from "../../photo/storage-policy.js";

/**
 * V16 — Mother Darkroom : API HTTP (loopback).
 * Pellicules, numérisation, vues, rendu négatif, exports. Aucun secret, originaux jamais modifiés.
 */

async function readBody(request: any, max = 120_000_000): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > max) throw Object.assign(new Error("Corps trop volumineux."), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = Buffer.from(b64, "base64").subarray(0).toString("latin1");
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

const sendBytes = (response: any, bytes: Uint8Array, mime: string) => {
  response.statusCode = 200;
  response.setHeader("Content-Type", mime);
  response.setHeader("Cache-Control", "no-store");
  response.end(Buffer.from(bytes as unknown as string));
};

export async function handleDarkroomRoute(
  service: DarkroomService,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  // Même politique que Photo Lab : aucun import/traitement photographique sur le profil Cloud.
  const storage = photoStoragePolicy();
  if (!storage.allowed && method !== "GET") {
    sendJson(response, 403, { ok: false, storageAvailable: false, error: storage.reason });
    return true;
  }
  try {
    if (path === "/api/darkroom/health" && method === "GET") {
      sendJson(response, 200, { ok: true, storageAvailable: storage.allowed, ...(await service.health()) });
      return true;
    }
    if (path === "/api/darkroom/rolls" && method === "GET") {
      sendJson(response, 200, { rolls: service.listRolls() });
      return true;
    }
    if (path === "/api/darkroom/rolls" && method === "POST") {
      const body = JSON.parse(await readBody(request) || "{}");
      const roll = service.createRoll(body);
      sendJson(response, 201, { roll });
      return true;
    }
    const rollMatch = path.match(/^\/api\/darkroom\/rolls\/([0-9a-f-]{36})$/);
    if (rollMatch && method === "GET") {
      const roll = service.getRoll(rollMatch[1]);
      if (!roll) { sendJson(response, 404, { error: "Pellicule introuvable." }); return true; }
      sendJson(response, 200, { roll });
      return true;
    }
    if (rollMatch && method === "PATCH") {
      const body = JSON.parse(await readBody(request) || "{}");
      const roll = service.updateRoll(rollMatch[1], body);
      if (!roll) { sendJson(response, 404, { error: "Pellicule introuvable." }); return true; }
      sendJson(response, 200, { roll });
      return true;
    }
    if (rollMatch && method === "DELETE") {
      sendJson(response, 200, { ok: service.deleteRoll(rollMatch[1]) });
      return true;
    }
    const importMatch = path.match(/^\/api\/darkroom\/rolls\/([0-9a-f-]{36})\/import$/);
    if (importMatch && method === "POST") {
      const body = JSON.parse(await readBody(request));
      const bytes = b64ToBytes(String(body.contentBase64 ?? ""));
      if (!bytes.length || !body.logicalPath) { sendJson(response, 400, { error: "contentBase64 + logicalPath requis." }); return true; }
      const result = await service.importScan(importMatch[1], String(body.logicalPath), bytes, { detectFrames: body.detectFrames !== false, grayscale: body.grayscale !== false });
      sendJson(response, 201, result);
      return true;
    }
    const viewMatch = path.match(/^\/api\/darkroom\/rolls\/([0-9a-f-]{36})\/views\/([0-9a-f-]{36})$/);
    if (viewMatch && method === "PATCH") {
      const body = JSON.parse(await readBody(request) || "{}");
      // Recette ET cadre/rotation sont appliqués indépendamment : un patch combiné
      // ne doit jamais perdre le cadre (bug constaté : ?? court-circuitait setViewFrame).
      const hasRecipe = body.recipe && typeof body.recipe === "object";
      const hasFrame = "frame" in body || "rotation" in body;
      let view = service.getRoll(viewMatch[1])?.views.find((v) => v.id === viewMatch[2]);
      if (!view) { sendJson(response, 404, { error: "Vue introuvable." }); return true; }
      if (hasRecipe) view = service.updateViewRecipe(viewMatch[1], viewMatch[2], body.recipe);
      if (hasFrame) view = service.setViewFrame(viewMatch[1], viewMatch[2], "frame" in body ? body.frame ?? null : view?.frame ?? null, body.rotation);
      if (!view) { sendJson(response, 404, { error: "Vue introuvable." }); return true; }
      sendJson(response, 200, { view });
      return true;
    }
    const renderMatch = path.match(/^\/api\/darkroom\/rolls\/([0-9a-f-]{36})\/views\/([0-9a-f-]{36})\/render$/);
    if (renderMatch && method === "GET") {
      // ?invert=0 : rendu "avant" (sans inversion) pour la comparaison avant/après, sans persister.
      const override = url.searchParams.get("invert") === "0" ? { invert: false } : undefined;
      const r = await service.renderView(renderMatch[1], renderMatch[2], override, Number(url.searchParams.get("maxWidth")) || 1200);
      sendBytes(response, new Uint8Array(r.buffer), "image/jpeg");
      return true;
    }
    const histMatch = path.match(/^\/api\/darkroom\/rolls\/([0-9a-f-]{36})\/views\/([0-9a-f-]{36})\/histogram$/);
    if (histMatch && method === "GET") {
      const r = await service.renderView(histMatch[1], histMatch[2]);
      sendJson(response, 200, { histogram: r.histogram, recipe: r.recipe, sha256: r.sha256 });
      return true;
    }
    const exportViewMatch = path.match(/^\/api\/darkroom\/rolls\/([0-9a-f-]{36})\/views\/([0-9a-f-]{36})\/export$/);
    if (exportViewMatch && method === "GET") {
      const format = (url.searchParams.get("format") ?? "jpeg") as "jpeg" | "png" | "tiff";
      if (!["jpeg", "png", "tiff"].includes(format)) { sendJson(response, 400, { error: "format jpeg|png|tiff" }); return true; }
      const r = await service.exportView(exportViewMatch[1], exportViewMatch[2], format, Number(url.searchParams.get("maxWidth")) || 4000);
      sendBytes(response, r.bytes, r.mime);
      return true;
    }
    const sheetMatch = path.match(/^\/api\/darkroom\/rolls\/([0-9a-f-]{36})\/contact-sheet$/);
    if (sheetMatch && method === "GET") {
      const r = await service.contactSheet(sheetMatch[1], Number(url.searchParams.get("cols")) || 6);
      sendBytes(response, r.bytes, r.mime);
      return true;
    }
    const diptychMatch = path.match(/^\/api\/darkroom\/rolls\/([0-9a-f-]{36})\/diptych$/);
    if (diptychMatch && method === "GET") {
      const a = url.searchParams.get("a"), b = url.searchParams.get("b");
      if (!a || !b) { sendJson(response, 400, { error: "a + b requis." }); return true; }
      const r = await service.diptych(diptychMatch[1], a, b);
      sendBytes(response, r.bytes, r.mime);
      return true;
    }
    return false;
  } catch (error) {
    const status = (error as any)?.status ?? 500;
    sendJson(response, status, { error: status === 500 ? "Erreur interne darkroom." : String((error as Error).message) });
    return true;
  }
}
