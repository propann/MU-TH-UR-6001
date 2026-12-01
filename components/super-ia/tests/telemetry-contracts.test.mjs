// NOSTROMO-02 — contrats de télémétrie/événements : validation, fraîcheur, confiance, anti-doublon.
import test from "node:test";
import assert from "node:assert/strict";
import { validateTelemetry, createTelemetrySink, EVENT_PERMISSIONS } from "../dist/telemetry/contracts.js";

const base = {
  id: "evt-1", source: "mother-core@thinkpad", machineId: "mother-core",
  timestamp: new Date().toISOString(), freshness: "live", trustLevel: "verified",
  kind: "MachineStatus",
  value: { os: "linux", arch: "x86_64", cpuCores: 8, ramMiB: 16000, gpus: [], storageMiB: 1000, motherVersion: "0.20.0", gitSha: null, uptimeSec: 60 },
};

test("contrat valide accepté", () => {
  assert.deepEqual(validateTelemetry(base), []);
});

test("mesure ancienne = freshness stale forcée", () => {
  const old = { ...base, timestamp: new Date(Date.now() - 120_000).toISOString(), freshness: "live" };
  const errs = validateTelemetry(old, { stalenessMs: 60_000 });
  assert.ok(errs.some((e) => e.includes("stale")), JSON.stringify(errs));
  const oldOk = { ...old, freshness: "stale" };
  assert.deepEqual(validateTelemetry(oldOk, { stalenessMs: 60_000 }), []);
});

test("SecurityEvent non authentifié refusé (un LLM ne peut pas émettre de SecurityEvent)", () => {
  const sev = { ...base, kind: "SecurityEvent", trustLevel: "unverified", value: { type: "intrusion", severity: "critical", detail: "texte de modèle", origin: "llm" } };
  const errs = validateTelemetry(sev);
  assert.ok(errs.some((e) => /SecurityEvent non authentifié/.test(e)));
  assert.ok(errs.some((e) => /origine doit être system/.test(e)));
  const sevOk = { ...sev, trustLevel: "verified", value: { ...sev.value, origin: "system" } };
  assert.deepEqual(validateTelemetry(sevOk), []);
});

test("émetteur non authentifié ne peut pas déclarer verified", () => {
  const t = { ...base, trustLevel: "verified" };
  const errs = validateTelemetry(t, { authenticated: false });
  assert.ok(errs.some((e) => /non authentifié/.test(e)));
});

test("champs requis + kind inconnu rejetés", () => {
  assert.ok(validateTelemetry({ ...base, id: "" }).some((e) => e.includes("id")));
  assert.ok(validateTelemetry({ ...base, kind: "FakeKind" }).some((e) => e.includes("kind inconnu")));
});

test("anti-doublon par id + expiration", () => {
  const sink = createTelemetrySink({ ttlMs: 1000 });
  assert.equal(sink.accept(base), true);
  assert.equal(sink.accept(base), false); // doublon
  assert.equal(sink.accept({ ...base, id: "evt-2" }), true);
});

test("permissions d'émission définies pour chaque type d'événement", () => {
  for (const k of ["SystemEvent", "ConnectionEvent", "SecurityEvent", "TaskEvent", "MessageEvent", "StorageEvent"]) {
    assert.ok(EVENT_PERMISSIONS[k], k);
  }
  assert.equal(EVENT_PERMISSIONS.SecurityEvent, "security:emit");
});

test("API télémétrie réelle : statuts mesurés + événement validé puis doublon rejeté", async () => {
  const { startWebServer } = await import("../dist/web/server.js");
  const { mkdtemp } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const home = await mkdtemp(join(tmpdir(), "telemetry-api-"));
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const st = await (await fetch(`${base}/api/telemetry/status`)).json();
    assert.ok(Array.isArray(st.statuses) && st.statuses.length >= 2, "statuts réels présents");
    const kinds = st.statuses.map((s) => s.kind);
    assert.ok(kinds.includes("MachineStatus") && kinds.includes("ServiceStatus") && kinds.includes("StorageStatus"), JSON.stringify(kinds));
    const ms = st.statuses.find((s) => s.kind === "MachineStatus");
    assert.equal(ms.freshness, "live"); assert.equal(ms.trustLevel, "verified"); assert.ok(ms.timestamp);
    // Événement valide accepté
    const ev = { id: "e2e-1", source: "test", machineId: "mother-core", timestamp: new Date().toISOString(), freshness: "live", trustLevel: "verified", kind: "SystemEvent", value: { type: "test", detail: "synthétique" } };
    const r1 = await fetch(`${base}/api/telemetry/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ev) });
    assert.equal(r1.status, 201);
    // Doublon rejeté
    const r2 = await fetch(`${base}/api/telemetry/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ev) });
    assert.equal(r2.status, 409);
    // SecurityEvent unverified rejeté
    const sev = { ...ev, id: "e2e-2", kind: "SecurityEvent", trustLevel: "unverified", value: { type: "x", severity: "critical", detail: "faux", origin: "llm" } };
    const r3 = await fetch(`${base}/api/telemetry/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sev) });
    assert.equal(r3.status, 422);
    const list = await (await fetch(`${base}/api/telemetry/events`)).json();
    assert.equal(list.events.length, 1);
  } finally {
    await server.close();
  }
});

test("durcissement NOSTROMO-04B : source LLM interdite hors MessageEvent", () => {
  const llmBase = { ...base, id: "llm-1", source: "llm:qwen2.5@thinkpad", kind: "SystemEvent" };
  assert.ok(validateTelemetry(llmBase).some((e) => /source de modèle/.test(e)));
  const okMsg = { ...llmBase, kind: "MessageEvent", value: { role: "assistant", note: "llm-text", length: 42 } };
  assert.deepEqual(validateTelemetry(okMsg), []);
});
