// NETWORK-EXPANSION-02 LOT 5 — résilience : le nœud démarre SANS Internet, sans attente réseau infinie.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";
import { createPersistentJobQueue } from "../dist/link/jobs.js";

test("démarrage local rapide sans dépendance réseau (loopback, < 5 s)", async () => {
  const home = await mkdtemp(join(tmpdir(), "offline-"));
  const t0 = Date.now();
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null }); // port 0 = éphémère, aucune interface externe
  const dt = Date.now() - t0;
  assert.ok(dt < 5000, `démarrage en ${dt} ms`);
  const r = await fetch(`http://127.0.0.1:${server.port}/healthz`);
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.ok, true);
  await server.close();
  await rm(home, { recursive: true, force: true });
  console.log(`  démarrage hors ligne: ${dt} ms`);
});

test("file de tâches : reprise après 'crash' (running -> queued), aucune perte silencieuse", async () => {
  const dir = await mkdtemp(join(tmpdir(), "resil-"));
  try {
    const q1 = createPersistentJobQueue(dir);
    const j = await q1.enqueue({ type: "thumbnail", implemented: true, inputs: { asset: "sha256:resil" }, requestedBy: "test" });
    await q1.claim(() => true); // passe en running
    // "crash" : nouveau queue sur le même répertoire
    const q2 = createPersistentJobQueue(dir);
    const after = await q2.get(j.id);
    assert.equal(after.state, "queued", "running retombe en queued au rechargement");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
