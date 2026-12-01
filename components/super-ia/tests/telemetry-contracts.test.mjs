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
