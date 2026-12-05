import test from "node:test";
import assert from "node:assert/strict";
import { AvailabilityTracker } from "../dist/machines/availability.js";

const machine = { id: "m1", label: "M1", platform: "linux", transport: "ssh", host: "192.0.2.1", port: 22, user: "u", enabled: true, authMode: "key", sessionName: "s", notes: "", createdAt: "", updatedAt: "" };

test("LOT 3: snapshot ne sonde jamais (état configured, non sondée)", () => {
  const t = new AvailabilityTracker(30_000);
  const snap = t.snapshot(machine);
  assert.equal(snap.state, "configured");
  assert.equal(snap.networkReachable, false);
  assert.equal(snap.engineState, "unknown");
  assert.equal(snap.lastSeen, "");
});

test("LOT 3: refresh ne sonde qu'une fois par TTL même avec 10 appels", async () => {
  const t = new AvailabilityTracker(60_000, 1_000, 5_000, 0);
  let calls = 0;
  const prober = async () => { calls += 1; return { state: "reachable", networkReachable: true, engineState: "online", detail: "ok" }; };
  for (let i = 0; i < 10; i++) t.refresh(machine, prober);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(calls, 1);
  assert.equal(t.snapshot(machine).state, "reachable");
  assert.ok(t.snapshot(machine).lastSeen !== "");
});

test("LOT 3: backoff après échec — les sondes sont espacées, pas à chaque appel", async () => {
  const t = new AvailabilityTracker(10, 200, 1_000, 0);
  let calls = 0;
  const prober = async () => { calls += 1; throw new Error("connexion refusée"); };
  t.refresh(machine, prober);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(t.snapshot(machine).state, "offline");
  assert.equal(t.snapshot(machine).networkReachable, false);
  for (let i = 0; i < 5; i++) t.refresh(machine, prober); // dans la fenêtre de backoff
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(calls, 1); // aucune nouvelle sonde pendant le backoff
});

test("LOT 3: remember déduplique les appels concurrents et met en cache", async () => {
  const t = new AvailabilityTracker();
  let calls = 0;
  const fn = async () => { calls += 1; await new Promise((r) => setTimeout(r, 30)); return 42; };
  const results = await Promise.all([t.remember("k", 60_000, fn), t.remember("k", 60_000, fn), t.remember("k", 60_000, fn)]);
  assert.deepEqual(results, [42, 42, 42]);
  assert.equal(calls, 1);
  assert.equal(await t.remember("k", 60_000, fn), 42);
  assert.equal(calls, 1); // cache frais : pas de nouvel appel
});

test("LOT 3: révocation fige l'état et bloque les sondes", async () => {
  const t = new AvailabilityTracker(60_000);
  let calls = 0;
  const prober = async () => { calls += 1; return { state: "reachable", networkReachable: true, engineState: "online", detail: "ok" }; };
  t.revoke("m1");
  assert.equal(t.snapshot(machine).state, "revoked");
  t.refresh(machine, prober);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(calls, 0);
  assert.equal(t.snapshot(machine).state, "revoked");
});

test("LOT 3: getOrProbe retourne le cache frais sans re-sonder", async () => {
  const t = new AvailabilityTracker(60_000, 10, 100, 0);
  let calls = 0;
  const prober = async () => { calls += 1; return { state: "available", networkReachable: true, engineState: "online", detail: "ok" }; };
  const a = await t.getOrProbe(machine, prober);
  const b = await t.getOrProbe(machine, prober);
  assert.equal(a.state, "available");
  assert.equal(b.state, "available");
  assert.equal(calls, 1);
});
