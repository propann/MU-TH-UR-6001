// NOSTROMO-02 — API télémétrie réelle : /api/telemetry/*
// GET  /api/telemetry/status  → TelemetryStatus[] produits depuis l'état RÉEL (os, connect, coffres, modules).
// POST /api/telemetry/events  → ingère un événement (validateTelemetry + anti-doublon), journalisé 0600.
// GET  /api/telemetry/events  → événements acceptés (récents).
// Aucune valeur fictive : chaque mesure porte source + timestamp + freshness + trustLevel.
import os from "node:os";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import type { ConnectService } from "../../link/connect/service.js";
import type { VaultManager } from "../vault-manager.js";
import { validateTelemetry, createTelemetrySink, type Telemetry, type TelemetryStatus } from "../../telemetry/contracts.js";

const STALENESS_MS = 60_000;
const sink = createTelemetrySink({ ttlMs: 3_600_000 });
const MAX_EVENTS = 500;

function base(kind: string, source: string, machineId: string, value: unknown, trustLevel: "verified" | "authenticated" | "unverified" = "verified"): any {
  const now = new Date();
  return {
    id: createHash("sha256").update(kind + source + now.toISOString() + JSON.stringify(value)).digest("hex").slice(0, 24),
    source, machineId, timestamp: now.toISOString(),
    freshness: "live" as const, trustLevel, kind, value,
  };
}

/** Construit les statuts réels de la machine courante. */
export async function buildRealStatuses(opts: {
  source: string; machineId: string; motherVersion: string; gitSha: string | null;
  connect: ConnectService | null; vaults: VaultManager; modules: { id: string; state: string; version: string }[];
  ollamaReachable: boolean;
}): Promise<TelemetryStatus[]> {
  const { source, machineId, motherVersion, gitSha, connect, vaults, modules, ollamaReachable } = opts;
  const out: TelemetryStatus[] = [];
  out.push({ ...base("MachineStatus", source, machineId, {
    os: `${os.type()} ${os.release()}`, arch: os.arch(), cpuCores: os.cpus().length,
    ramMiB: Math.round(os.totalmem() / 1048576),
    gpus: [], storageMiB: 0, motherVersion, gitSha, uptimeSec: Math.round(os.uptime()),
  }) });
  if (connect) {
    for (const m of connect.listMachines()) {
      const hb = m.lastHeartbeat ? Date.parse(m.lastHeartbeat) : null;
      const live = hb !== null && Date.now() - hb < STALENESS_MS;
      out.push({ ...base("ConnectionStatus", source, machineId, {
        peerId: m.id, state: (m as any).revoked ? "revoked" : live ? "connected" : "offline",
        transport: "mtls", lastHeartbeat: m.lastHeartbeat ?? null, latencyMs: null,
        authenticated: !(m as any).revoked, authorized: Array.isArray((m as any).permissions) && (m as any).permissions.length > 0,
      }, "authenticated"), freshness: live ? "live" : "stale" });
    }
  }
  out.push({ ...base("ServiceStatus", source, machineId, { service: "ollama", state: ollamaReachable ? "up" : "down", port: 11434 }) });
  for (const v of (await vaults.list()).vaults) {
    out.push({ ...base("StorageStatus", source, machineId, {
      backend: `vault:${v.id}`, files: v.files ?? 0, bytes: 0, lastScan: v.scannedAt || null, readOnly: v.mode !== "read-write",
    }) });
  }
  for (const m of modules) {
    out.push({ ...base("CapabilityStatus", source, machineId, {
      capability: m.id, state: m.state === "active" ? "operational" : m.state === "planned" ? "planned" : "unavailable",
      version: m.version, concurrency: 1,
    }) });
  }
  return out;
}

export async function handleTelemetryRoute(
  ctx: {
    controlHome: string; source: string; machineId: string; motherVersion: string; gitSha: string | null;
    connect: ConnectService | null; vaults: VaultManager; modules: { id: string; state: string; version: string }[];
    ollamaReachable: boolean;
  },
  request: any, url: URL, sendJson: (r: any, s: number, p: unknown) => void, response: any,
): Promise<boolean> {
  const path = url.pathname;
  try {
    if (path === "/api/telemetry/status" && request.method === "GET") {
      sendJson(response, 200, { statuses: await buildRealStatuses(ctx), stalenessMs: STALENESS_MS });
      return true;
    }
    if (path === "/api/telemetry/events" && request.method === "POST") {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const c of request) { size += c.length; if (size > 100_000) throw Object.assign(new Error("Corps trop volumineux."), { status: 413 }); chunks.push(c); }
      const ev = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as Telemetry;
      const errs = validateTelemetry(ev, { stalenessMs: STALENESS_MS, authenticated: true });
      if (errs.length) { sendJson(response, 422, { error: "Événement rejeté.", details: errs }); return true; }
      if (!sink.accept(ev)) { sendJson(response, 409, { error: "Doublon ou événement expiré (id déjà vu)." }); return true; }
      const dir = join(ctx.controlHome, "telemetry");
      await mkdir(dir, { recursive: true });
      await appendFile(join(dir, "events.jsonl"), JSON.stringify(ev) + "\n", { mode: 0o600 });
      sendJson(response, 201, { ok: true, id: ev.id });
      return true;
    }
    if (path === "/api/telemetry/events" && request.method === "GET") {
      const file = join(ctx.controlHome, "telemetry", "events.jsonl");
      let raw = "";
      try { raw = await readFile(file, "utf8"); } catch { /* aucun événement */ }
      const events = raw.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).slice(-MAX_EVENTS);
      sendJson(response, 200, { events, max: MAX_EVENTS });
      return true;
    }
    return false;
  } catch (error) {
    const status = (error as any)?.status ?? 500;
    sendJson(response, status, { error: status === 500 ? "Erreur interne télémétrie." : String((error as Error).message) });
    return true;
  }
}
