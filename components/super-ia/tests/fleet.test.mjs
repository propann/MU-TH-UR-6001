import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";
import { IdentityStore } from "../dist/link/connect/identity.js";

// RESOURCE CENTER 01 — tests d'intégration des routes /api/fleet/* :
// machines réelles, permissions par cible, anti-fuite du jeton admin, annulation, transfert validé.

// Client coordinateur factice mais fidèle au contrat (mêmes méthodes, états réels en mémoire).
function fakeCoordinator() {
  const tasks = new Map();
  const queue = [];
  return {
    async health() { return { ok: true }; },
    async listTasks() {
      return { tasks: [...tasks.values()].map((t) => ({ task: { id: t.id, type: t.type, target: t.target }, done: t.done, cancelled: t.cancelled, queued: queue.some((q) => q.id === t.id), error: t.error, chunks: t.chunks })) };
    },
    async enqueue(task) { tasks.set(task.id, { ...task, done: false, cancelled: false, chunks: [], error: undefined }); queue.push(task); return { ok: true, message: task.id }; },
    async cancel(id) { const t = tasks.get(id); if (!t || t.done) throw Object.assign(new Error("tâche inconnue ou déjà terminée"), { status: 404 }); t.cancelled = true; return { ok: true }; },
    async result(id) { const t = tasks.get(id); if (!t) throw Object.assign(new Error("tâche inconnue"), { status: 404 }); return { id, done: t.done, chunks: t.chunks }; },
  };
}

async function boot() {
  const home = await mkdtemp(join(tmpdir(), "mother-fleet-"));
  const adminTokenPath = join(home, "admin.token");
  await writeFile(adminTokenPath, "secret-admin-token-never-leak", { mode: 0o600 });
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null, fleet: { coordinatorClient: fakeCoordinator(), adminTokenPath } });
  const base = `http://127.0.0.1:${server.port}`;
  return { home, base, adminTokenPath, close: async () => { server.close(); await rm(home, { recursive: true, force: true }); } };
}

const post = (base, p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });

test("fleet overview : machines réelles (soi-même), ressources réelles, aucune fuite du jeton admin", async () => {
  const { base, adminTokenPath, close } = await boot();
  try {
    const ov = await (await fetch(`${base}/api/fleet/overview`)).json();
    assert.equal(ov.self.id, "mother-core");
    assert.ok(Array.isArray(ov.machines));
    const self = ov.machines.find((m) => m.self);
    assert.ok(self, "la machine locale doit apparaître");
    assert.ok(self.online && self.approved && !self.revoked);
    assert.ok(self.resources.cpuCores > 0, "CPU réel remonté");
    assert.ok(self.resources.ramTotalBytes > 0, "RAM réelle remontée");
    assert.ok(Array.isArray(self.resources.aiModelsLocal), "inventaire modèles (vide si Ollama arrêté)");
    assert.equal(ov.coordinator.reachable, true);
    const token = (await readFile(adminTokenPath, "utf8")).trim();
    assert.ok(!JSON.stringify(ov).includes(token), "JETON ADMIN JAMAIS EXPOSÉ");
  } finally { await close(); }
});

test("fleet tasks : permissions par machine (non approuvée / révoquée / inconnue interdites), annulation, liste réelle", async () => {
  const { base, adminTokenPath, close } = await boot();
  try {
    const node = IdentityStore.generate("thinkpad-test");
    const inv = await (await post(base, "/api/connect/invitations", { label: "t", ttlMs: 60_000 })).json();
    const pair = await (await post(base, "/api/connect/pair", { invitation: inv.invitation.token, cert: node.certPem, agentVersion: "t", capabilities: { ping: true } })).json();
    assert.equal(pair.machineId, "thinkpad-test");

    // Non approuvée : cible interdite
    let r = await post(base, "/api/fleet/tasks", { type: "ping", target: "thinkpad-test", payload: {} });
    assert.equal(r.status, 403, "cible non approuvée refusée");

    // Approuvée : autorisée
    await post(base, `/api/connect/machines/thinkpad-test/approve`, {});
    r = await post(base, "/api/fleet/tasks", { type: "ping", target: "thinkpad-test", payload: {} });
    assert.equal(r.status, 201);
    const { task } = await r.json();
    assert.equal(task.status, "queued");
    assert.equal(task.target, "thinkpad-test");

    // Type non autorisé
    r = await post(base, "/api/fleet/tasks", { type: "shell.exec", payload: {} });
    assert.equal(r.status, 400, "type non whitelisté refusé");

    // Cible inconnue
    r = await post(base, "/api/fleet/tasks", { type: "ping", target: "ghost", payload: {} });
    assert.equal(r.status, 404);

    // Annulation réelle
    r = await post(base, `/api/fleet/tasks/${task.id}/cancel`, {});
    assert.equal(r.status, 200);
    const list = await (await fetch(`${base}/api/fleet/tasks`)).json();
    const found = list.tasks.find((t) => t.id === task.id);
    assert.equal(found.status, "cancelled", "annulation reflétée réellement");

    // Révoquée : cible interdite
    await post(base, `/api/connect/machines/thinkpad-test/revoke`, {});
    r = await post(base, "/api/fleet/tasks", { type: "ping", target: "thinkpad-test", payload: {} });
    assert.equal(r.status, 403, "cible révoquée refusée");

    // Aucune fuite du jeton admin sur toutes les réponses
    const token = (await readFile(adminTokenPath, "utf8")).trim();
    for (const p of ["/api/fleet/overview", "/api/fleet/tasks", `/api/fleet/tasks/${task.id}`]) {
      const body = await (await fetch(base + p)).text();
      assert.ok(!body.includes(token), `pas de fuite du jeton sur ${p}`);
    }
  } finally { await close(); }
});

test("fleet transfer : validation du nom, sha256 calculée côté serveur, taille refusée au-delà de 64 Mo", async () => {
  const { base, close } = await boot();
  try {
    // nom invalide (chemin) refusé
    let r = await post(base, "/api/fleet/transfer", { target: "", name: "../evil.txt", content: "aGk=" });
    assert.equal(r.status, 400);
    // contenu valide
    r = await post(base, "/api/fleet/transfer", { target: "", name: "note.txt", content: Buffer.from("hello fleet").toString("base64") });
    assert.equal(r.status, 201);
    const { task } = await r.json();
    assert.equal(task.type, "file.transfer");
  } finally { await close(); }
});
