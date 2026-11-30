import type { ReadingState } from "../reading-state.js";

/**
 * Knowledge Studio — état de lecture (favoris, historique, annotations).
 * Stocké dans le home de contrôle, jamais dans un coffre monté (lecture seule).
 * Serveur privé loopback uniquement.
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

const json = (request: any) => readBody(request).then((raw) => (raw ? JSON.parse(raw) : {}));

export async function handleReadingRoute(
  state: ReadingState,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  try {
    // GET : vault en query ; POST : vault dans le body (cohérent avec /api/docs).
    if (path === "/api/reading/favorites" && method === "GET") {
      const vault = url.searchParams.get("vault") ?? "memory";
      sendJson(response, 200, { vault, favorites: state.listFavorites(vault) });
      return true;
    }
    if (path === "/api/reading/favorites" && method === "POST") {
      const body = await json(request);
      const vault = String(body.vault ?? "memory");
      sendJson(response, 200, await state.toggleFavorite(vault, String(body.path || "")));
      return true;
    }
    if (path === "/api/reading/history" && method === "GET") {
      const vault = url.searchParams.get("vault") ?? "memory";
      sendJson(response, 200, { vault, history: state.listHistory(vault, 50) });
      return true;
    }
    if (path === "/api/reading/history" && method === "POST") {
      const body = await json(request);
      const vault = String(body.vault ?? "memory");
      const p = String(body.path || "");
      if (!p) { sendJson(response, 400, { error: "Paramètre path requis." }); return true; }
      await state.touchHistory(vault, p);
      sendJson(response, 200, { ok: true });
      return true;
    }
    if (path === "/api/reading/annotations" && method === "GET") {
      const vault = url.searchParams.get("vault") ?? "memory";
      const doc = url.searchParams.get("path") ?? "";
      sendJson(response, 200, { vault, path: doc, annotations: state.listAnnotations(vault, doc) });
      return true;
    }
    if (path === "/api/reading/annotations" && method === "POST") {
      const body = await json(request);
      const vault = String(body.vault ?? "memory");
      const doc = String(body.path || "");
      if (!doc) { sendJson(response, 400, { error: "Paramètre path requis." }); return true; }
      sendJson(response, 201, { annotation: await state.addAnnotation(vault, doc, String(body.quote ?? ""), String(body.note ?? "")) });
      return true;
    }
    if (path === "/api/reading/annotations/delete" && method === "POST") {
      const body = await json(request);
      sendJson(response, (await state.deleteAnnotation(String(body.id || ""))) ? 200 : 404, { ok: true });
      return true;
    }
    return false;
  } catch (error) {
    const status = (error as any)?.status ?? 500;
    sendJson(response, status, { error: status === 500 ? "Erreur interne lecture." : String((error as Error).message) });
    return true;
  }
}
