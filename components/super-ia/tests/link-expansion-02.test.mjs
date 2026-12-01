// NETWORK-EXPANSION-02 — routage local/distante + découverte mDNS (purs, sans réseau).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { routeJob } from "../dist/link/routing.js";
import { createPersistentJobQueue } from "../dist/link/jobs.js";
import { createCapabilityRegistry } from "../dist/link/capabilities.js";
import { encodeName, decodeName, buildAnnouncement, parseMdnsResponse, buildTxtRecord } from "../dist/link/discovery.js";

test("routage : machine distante disponible → remote", async () => {
  const dir = await mkdtemp(join(tmpdir(), "routing-"));
  try {
    const q = createPersistentJobQueue(dir);
    const reg = createCapabilityRegistry();
    reg.register({ id: "pc-fixe", arch: "x86_64", cpuCores: 32, ramMiB: 65536, gpus: [], storageMiB: 1e6, models: [], capabilities: { inference: "operational" }, state: "online", load: 0.2, permissions: ["job:inference"] });
    const d = await routeJob(q, reg, { type: "inference", inputs: { prompt: "synth" }, requestedBy: "mother-core", permission: "job:inference", localCaps: { has: () => true } });
    assert.equal(d.route, "remote"); assert.equal(d.machineId, "pc-fixe");
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("routage : aucune distante → local (nœud autonome, pas d'attente)", async () => {
  const dir = await mkdtemp(join(tmpdir(), "routing-"));
  try {
    const q = createPersistentJobQueue(dir);
    const reg = createCapabilityRegistry(); // vide = hors ligne
    const d = await routeJob(q, reg, { type: "inference", inputs: {}, requestedBy: "mother-core", permission: "job:inference", localCaps: { has: () => true } });
    assert.equal(d.route, "local"); assert.match(d.reason, /locale/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("routage : ni distante ni locale → indisponibilité annoncée, tâche failed (jamais d'attente infinie)", async () => {
  const dir = await mkdtemp(join(tmpdir(), "routing-"));
  try {
    const q = createPersistentJobQueue(dir);
    const reg = createCapabilityRegistry();
    const d = await routeJob(q, reg, { type: "raw-develop", inputs: {}, requestedBy: "mother-core", permission: "job:raw-develop", localCaps: { has: () => false } });
    assert.equal(d.route, "unavailable"); assert.match(d.reason, /indisponible/i);
    const job = await q.get(d.route === "unavailable" ? (await q.list())[0].id : "");
    assert.equal(job.state, "failed");
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("mDNS : encode/décode de noms, annonce parsable, découverte JAMAIS autorisée", () => {
  const enc = encodeName("_mother._tcp.local");
  const dec = decodeName(enc, 0);
  assert.equal(dec.name, "_mother._tcp.local");
  const pkt = buildAnnouncement({ id: "thinkpad", fingerprint: "abc123", host: "thinkpad.local", port: 8767, version: "0.20.0" });
  const peers = parseMdnsResponse(pkt, "192.168.2.59");
  assert.equal(peers.length, 1);
  assert.equal(peers[0].id, "thinkpad");
  assert.equal(peers[0].port, 8767);
  assert.equal(peers[0].authorized, false); // découverte ≠ autorisation
  assert.equal(peers[0].txt.auth, "pair-required");
  assert.ok(!new TextDecoder().decode(buildTxtRecord({ id: "x", fingerprint: "y", port: 1, version: "z" })).includes("PRIVATE"));
});
