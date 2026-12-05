import type { FleetService } from "../../link/fleet/service.js";

/**
 * RESOURCE CENTER 01 — API flotte (loopback, mêmes garde-fous que /api/connect).
 * - Données réelles uniquement (registre Connect + coordinateur NOVPN).
 * - Le jeton admin du coordinateur reste côté serveur : aucune réponse ne le contient.
 * - Cible (target) interdite si machine inconnue, non approuvée ou révoquée.
 */

async function readBody(request: any, max = 70 << 20): Promise<string> {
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

// Le jeton admin du coordinateur n'est lu que côté FleetService (fichier 0600) :
// aucune réponse de ces routes ne peut le contenir (les tests le vérifient).
export async function handleFleetRoute(
  service: FleetService,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  try {
    if (path === "/api/fleet/overview" && method === "GET") {
      const overview = await service.overview();
      sendJson(response, 200, overview);
      return true;
    }
    if (path === "/api/fleet/machines" && method === "GET") {
      sendJson(response, 200, { machines: await service.machines() });
      return true;
    }
    if (path === "/api/fleet/tasks" && method === "GET") {
      sendJson(response, 200, { tasks: await service.listTasks() });
      return true;
    }
    if (path === "/api/fleet/tasks" && method === "POST") {
      const body = await json(request);
      const task = await service.enqueueTask({
        type: String(body.type || "") as never,
        target: body.target ? String(body.target) : undefined,
        payload: (body.payload ?? {}) as Record<string, unknown>,
      });
      sendJson(response, 201, { task });
      return true;
    }
    const cancelMatch = path.match(/^\/api\/fleet\/tasks\/([^/]+)\/cancel$/);
    if (cancelMatch && method === "POST") {
      await service.cancelTask(decodeURIComponent(cancelMatch[1]));
      sendJson(response, 200, { ok: true });
      return true;
    }
    const statusMatch = path.match(/^\/api\/fleet\/tasks\/([^/]+)$/);
    if (statusMatch && method === "GET") {
      sendJson(response, 200, { task: await service.taskStatus(decodeURIComponent(statusMatch[1])) });
      return true;
    }
    if (path === "/api/fleet/transfer" && method === "POST") {
      const body = await json(request);
      const task = await service.enqueueTask({
        type: "file.transfer",
        target: body.target ? String(body.target) : undefined,
        payload: { name: String(body.name || ""), content: String(body.content || "") },
      });
      sendJson(response, 201, { task });
      return true;
    }
    return false;
  } catch (error) {
    const status = (error as any)?.status ?? 500;
    sendJson(response, status, { error: status === 500 ? "Erreur interne flotte." : String((error as Error).message) });
    return true;
  }
}
