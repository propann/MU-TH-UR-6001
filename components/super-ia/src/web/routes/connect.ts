import type { ConnectService } from "../../link/connect/service.js";

/**
 * V06B — Mother Connect : API d'appairage et de supervision des machines (loopback).
 * - Invitations temporaires à usage unique, approbation explicite opérateur.
 * - Certificats vérifiés par empreinte ; aucune clé privée ne transite ni ne sort.
 * - Heartbeats avec état réel (en ligne / hors ligne), aucune télémétrie fictive.
 */

async function readBody(request: any, max = 200_000): Promise<string> {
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

export async function handleConnectRoute(
  service: ConnectService,
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const path = url.pathname;
  const method = request.method;
  try {
    if (path === "/api/connect/status" && method === "GET") {
      // Identité propre : empreinte + certificat public, JAMAIS la clé privée.
      sendJson(response, 200, { identity: { id: service.identity.id, fingerprint: service.identity.fingerprint, cert: service.identity.certPem }, machines: service.listMachines() });
      return true;
    }
    if (path === "/api/connect/invitations" && method === "GET") {
      sendJson(response, 200, { invitations: service.registry.listInvitations() });
      return true;
    }
    if (path === "/api/connect/invitations" && method === "POST") {
      const body = await json(request);
      const invitation = service.createInvitation(String(body.label || ""), body.ttlMs ? Number(body.ttlMs) : undefined);
      sendJson(response, 201, { invitation: { token: invitation.token, expiresAt: invitation.expiresAt, label: invitation.label } });
      return true;
    }
    if (path === "/api/connect/pair" && method === "POST") {
      const body = await json(request);
      const result = await service.pair(
        String(body.invitation || ""),
        String(body.cert || ""),
        String(body.challengeResponse || ""),
        String(body.agentVersion || "unknown"),
        (body.capabilities ?? {}) as Record<string, unknown>,
        body.label ? String(body.label) : undefined,
      );
      sendJson(response, result.status ?? 200, result);
      return true;
    }
    const approveMatch = path.match(/^\/api\/connect\/machines\/([^/]+)\/approve$/);
    if (approveMatch && method === "POST") {
      const machine = await service.approve(decodeURIComponent(approveMatch[1]));
      sendJson(response, machine ? 200 : 404, machine ? { ok: true, machine } : { error: "Machine inconnue." });
      return true;
    }
    const revokeMatch = path.match(/^\/api\/connect\/machines\/([^/]+)\/revoke$/);
    if (revokeMatch && method === "POST") {
      const machine = await service.revoke(decodeURIComponent(revokeMatch[1]));
      sendJson(response, machine ? 200 : 404, machine ? { ok: true, machine } : { error: "Machine inconnue." });
      return true;
    }
    if (path === "/api/connect/heartbeat" && method === "POST") {
      const body = await json(request);
      const machine = await service.heartbeat(
        String(body.machineId || ""),
        String(body.cert || ""),
        String(body.agentVersion || "unknown"),
        (body.capabilities ?? {}) as Record<string, unknown>,
      );
      sendJson(response, machine ? 200 : 403, machine ? { ok: true, lastHeartbeat: machine.lastHeartbeat } : { error: "Identité inconnue, non approuvée ou révoquée." });
      return true;
    }
    if (path === "/api/connect/machines" && method === "GET") {
      sendJson(response, 200, { machines: service.listMachines() });
      return true;
    }
    return false;
  } catch (error) {
    const status = (error as any)?.status ?? 500;
    sendJson(response, status, { error: status === 500 ? "Erreur interne connect." : String((error as Error).message) });
    return true;
  }
}
